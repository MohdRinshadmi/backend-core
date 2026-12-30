/** Milestone M3: six steps turn a file from anybody into a video for everybody, or into a clear refusal. */
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { before, describe, it } from "node:test";
import { expectProblem, requireService, sleep } from "../../tools/acceptance-kit.ts";
import {
  deadLettersOf, getLesson, getVideo, newCourse, newLesson, newPerson, newPublished, ok, play, publish, queueOf, readyVideo, settled, stepMessage, stepOf, STEPS, uploadVideo, videoFile,
  type Course, type Lesson, type Person, type Video,
} from "./helpers.ts";

let teacher: Person, course: Course;
before(async () => {
  await requireService();
  teacher = await newPerson("Tara Teacher");
  course = await newCourse(teacher);
});
const lesson = (): Promise<Lesson> => newLesson(teacher, course.id);
const at = (iso: string | null) => Date.parse(iso ?? "");

describe("a good video", () => {
  it("M3: goes through all steps in the right order", { timeout: 180_000 }, async () => {
    const l = await lesson();
    const bytes = videoFile("sample");
    const v = await settled(teacher, (await uploadVideo(teacher, l.id, bytes, { sha256: createHash("sha256").update(bytes).digest("hex") })).id);
    assert.deepEqual([v.status, v.failure, v.width, v.height], ["ready", null, 1280, 720]);
    assert.ok(Math.abs(v.duration_seconds! - 12) < 0.5, `12 seconds, and not ${v.duration_seconds}`);
    assert.deepEqual(v.steps.map((s) => [s.name, s.status, s.percent, s.attempts]), STEPS.map((name) => [name, "done", 100, 1]));
    const [probe, a, b, c, thumbnails, last] = v.steps as [Video["steps"][0], Video["steps"][0], Video["steps"][0], Video["steps"][0], Video["steps"][0], Video["steps"][0]];
    for (const r of [a, b, c]) {
      assert.ok(at(r.started_at) >= at(probe.finished_at), `${r.name} began before probe was done`);
      assert.ok(at(r.finished_at) <= at(thumbnails.started_at), `thumbnails began before ${r.name} was done`);
    }
    assert.ok(at(thumbnails.finished_at) <= at(last.started_at));
    assert.ok(v.ready_at);
    const after = await getLesson(teacher, l.id);
    assert.deepEqual([after.video?.id, after.next_video], [v.id, null]);
  });

  it("M3: is never made larger, and needs no sound", { timeout: 120_000 }, async () => {
    const v = await readyVideo(teacher, (await lesson()).id, "silent");
    assert.deepEqual([v.width, v.height, Math.round(v.duration_seconds!)], [320, 180, 4]);
    assert.deepEqual(v.steps.map((s) => s.status), ["done", "done", "skipped", "skipped", "done", "done"]);
  });
});

describe("a bad file", () => {
  const cases: [string, () => Buffer, string, object?][] = [
    ["random bytes", () => randomBytes(50_000), "not_a_video"],
    ["a playlist that points to files of the worker", () => Buffer.from("#EXTM3U\n#EXT-X-TARGETDURATION:10\n#EXTINF:10,\nfile:///etc/passwd\n#EXT-X-ENDLIST\n"), "not_a_video"],
    ["a picture", () => Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"), "not_a_video"],
    ["the first half of a video, whose header promises all of it", () => { const b = videoFile("sample"); return b.subarray(0, Math.floor(b.length * 0.55)); }, "broken_video"],
    ["a file that changed on its way", () => videoFile("silent"), "checksum_mismatch", { sha256: "0".repeat(64) }],
  ];
  for (const [what, bytes, code, fields] of cases) {
    it(`M3: fails with a reason: ${what}`, { timeout: 120_000 }, async () => {
      const l = await lesson();
      const v = await settled(teacher, (await uploadVideo(teacher, l.id, bytes(), fields)).id);
      assert.deepEqual([v.status, v.failure?.code], ["failed", code]);
      assert.doesNotMatch(v.failure!.message, /ffmpeg|ffprobe|\/tmp|0x[0-9a-f]{6}/i, "the message is for a teacher, and not for a developer");
      assert.notEqual(stepOf(v, "publish").status, "done");
      assert.ok(v.steps.every((s) => s.attempts <= 1), "a broken file does not get better when you try again");
      assert.deepEqual(await deadLettersOf(v.id), [], "a broken file is a normal answer, and no work for operators");
      const after = await getLesson(teacher, l.id);
      assert.deepEqual([after.video, after.next_video?.id], [null, v.id]);
    });
  }
});

describe("a video that takes the place of another one", () => {
  it("M3: appears only when it is ready, and a failed one changes nothing", { timeout: 180_000 }, async () => {
    const { teacher: owner, lesson: l } = await newPublished("silent");
    const old = (await getLesson(owner, l.id)).video!;
    const bad = await settled(owner, (await uploadVideo(owner, l.id, randomBytes(1000))).id);
    assert.equal(bad.status, "failed");
    assert.equal((await play(owner, l.id)).video_id, old.id);

    const next = await uploadVideo(owner, l.id, videoFile("sample"));
    for (;;) { // learners must have something to watch in every moment
      const [shown, state] = [(await play(owner, l.id)).video_id, (await getVideo(owner, next.id)).status];
      assert.ok([old.id, next.id].includes(shown));
      if (state !== "processing") { assert.equal(state, "ready"); break; }
      await sleep(300);
    }
    const after = await getLesson(owner, l.id);
    assert.deepEqual([after.video?.id, after.next_video], [next.id, null]);
  });

  it("M3: wins if it was uploaded later, also if it is finished earlier", { timeout: 180_000 }, async () => {
    const l = await lesson();
    const slow = await uploadVideo(teacher, l.id, videoFile("sample"));
    const fast = await uploadVideo(teacher, l.id, videoFile("silent"));
    const states = await Promise.all([settled(teacher, slow.id), settled(teacher, fast.id)]);
    assert.deepEqual(states.map((v) => v.status), ["ready", "ready"]);
    const after = await getLesson(teacher, l.id);
    assert.deepEqual([after.video?.id, after.next_video], [fast.id, null], "the older upload replaced the newer one");
  });
});

describe("messages", () => {
  it("M3: that come twice change nothing", { timeout: 120_000 }, async () => {
    const l = await lesson();
    const before = await readyVideo(teacher, l.id, "silent");
    for (const step of STEPS) for (let i = 0; i < 2; i++) await publish(queueOf(step), stepMessage(before.id, step));
    await publish("video.publish", stepMessage(before.id, "publish", { attempt: 7 }));
    await sleep(4000);
    assert.deepEqual(await getVideo(teacher, before.id), before);
    assert.deepEqual(await deadLettersOf(before.id), []);
  });

  it("M3: that come too early do not skip a step", { timeout: 120_000 }, async () => {
    const l = await lesson();
    const v = await uploadVideo(teacher, l.id, videoFile("sample"));
    for (let i = 0; i < 3; i++) await publish("video.publish", stepMessage(v.id, "publish"));
    const end = await settled(teacher, v.id);
    assert.equal(end.status, "ready");
    assert.ok(at(stepOf(end, "publish").started_at) >= at(stepOf(end, "thumbnails").finished_at), "a message alone published a video that was not ready");
    assert.ok(end.steps.every((s) => s.status === "done"));
  });
});

describe("publishing a course", () => {
  it("M3: needs a video in every lesson", { timeout: 120_000 }, async () => {
    const c = await newCourse(teacher);
    const go = () => teacher.patch<Course>(`/courses/${c.id}`, { status: "published" });
    expectProblem(await go(), 409, "course_not_ready");
    const l = await newLesson(teacher, c.id);
    expectProblem(await go(), 409, "course_not_ready");
    await readyVideo(teacher, l.id, "silent");
    const done = ok(await go());
    assert.equal(done.status, "published");
    assert.ok(done.published_at);
    assert.equal(Math.round(done.duration_seconds), 4);
    assert.equal(Math.round(done.lessons[0]!.duration_seconds!), 4);
  });
});
