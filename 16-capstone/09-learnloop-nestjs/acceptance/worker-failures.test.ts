/** Milestone M4: workers die, the storage goes away, and somebody sends nonsense. No video gets lost, and no queue stands still. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, expectProblem, expectStatus, requireService, sleep, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  command, DEAD_LETTER_FIELDS, deadLettersOf, expectFields, getVideo, newCourse, newLesson, newPerson, ok, operator, publish, readyVideo, runCommand, settled, stepMessage, stepOf, uploadVideo, videoFile,
  type DeadLetter, type Person, type Video,
} from "./helpers.ts";

let teacher: Person, courseId: string;
before(async () => {
  await requireService();
  teacher = await newPerson("Tara Teacher");
  courseId = (await newCourse(teacher)).id;
});
const upload = async (name: "silent" | "long"): Promise<Video> => uploadVideo(teacher, (await newLesson(teacher, courseId)).id, videoFile(name));
const find = (payload: string, not = "") =>
  waitFor(async () => ok(await operator.get<{ data: DeadLetter[] }>("/dead-letters?limit=100")).data.find((d) => d.payload === payload && d.id !== not), { timeoutMs: 15_000, intervalMs: 300, what: "the dead letter" });
/** Waits until a rendition really works, and returns the video in this moment. */
const working = (id: string) =>
  waitFor(async () => { const v = await getVideo(teacher, id); return v.steps.some((s) => s.name.startsWith("transcode") && s.status === "running" && s.percent > 0) && v; }, { timeoutMs: 60_000, intervalMs: 200, what: "a rendition with some percent" });

describe("dead letters", () => {
  it("M4: are only for operators", async () => {
    for (const opts of [{}, { apiKey: "wrong" }, { token: teacher.token }]) expectProblem(await api.get("/operations/dead-letters", opts), 401, "unauthenticated");
    expectProblem(await operator.post(`/dead-letters/${uniq("none")}/replay`), 404, "not_found");
  });

  it("M4: nonsense lands there at once, and the queue goes on", { timeout: 120_000 }, async () => {
    const mark = uniq("mark");
    const nonsense: [string, unknown][] = [
      ["video.transcode", `this is not JSON ${mark}`], ["video.transcode", { hello: mark }], ["video.transcode", stepMessage(uniq("no-video"), "transcode_360")],
      ["video.probe", stepMessage(uniq("no-video"), "probe", { attempt: -1 })], ["video.publish", stepMessage(uniq("no-video"), "launch_rocket")],
    ];
    const sent: [string, string][] = [];
    for (const [queue, message] of nonsense) sent.push([queue, await publish(queue, message)]);
    await readyVideo(teacher, (await newLesson(teacher, courseId)).id, "silent"); // stands behind the nonsense
    for (const [queue, payload] of sent) {
      const d = await find(payload);
      expectFields(d, DEAD_LETTER_FIELDS);
      assert.deepEqual([d.queue, d.reason, d.replayed_at], [queue, "invalid_message", null], payload);
      assert.ok(d.error, "tell the operator what was wrong");
    }
  });

  it("M4: can be tried again, once, and thrown away", async () => {
    const payload = await publish("video.thumbnails", `broken ${uniq("mark")}`);
    const first = await find(payload);
    assert.ok(ok(await operator.post<DeadLetter>(`/dead-letters/${first.id}/replay`), 202).replayed_at);
    expectProblem(await operator.post(`/dead-letters/${first.id}/replay`), 409, "already_replayed");
    const second = await find(payload, first.id); // it is still nonsense
    for (const d of [first, second]) expectStatus(await operator.delete(`/dead-letters/${d.id}`), 204);
    expectProblem(await operator.delete(`/dead-letters/${first.id}`), 404, "not_found");
  });
});

describe("long work", () => {
  it("M4: tells how far it is", { timeout: 300_000 }, async () => {
    const v = await upload("long");
    const seen = new Set<number>();
    const end = await waitFor(async () => {
      const now = await getVideo(teacher, v.id);
      const p = stepOf(now, "transcode_720").percent;
      assert.ok(seen.size === 0 || p >= Math.max(...seen) || stepOf(now, "transcode_720").attempts > 1, "the percentage went back");
      seen.add(p);
      return now.status !== "processing" && now;
    }, { timeoutMs: 280_000, intervalMs: 500, what: "the long video" });
    assert.equal(end.status, "ready");
    assert.ok(seen.size >= 4, `only these percentages were seen: ${[...seen].join(", ")}`);
  });

  it("M4: survives a worker that is killed, and repeats only what was open", { timeout: 420_000 }, async (t) => {
    const [kill, start] = [command("WORKER_KILL_CMD"), command("WORKER_START_CMD")];
    if (!kill || !start) return t.skip("WORKER_KILL_CMD and WORKER_START_CMD are not set");
    const { id } = await upload("long");
    await working(id);
    await runCommand(kill);
    const dead = await getVideo(teacher, id);
    await runCommand(start);
    const end = await settled(teacher, id, 360_000);
    assert.equal(end.status, "ready", JSON.stringify(end.failure));
    for (const s of dead.steps.filter((x) => x.status === "done")) assert.deepEqual(stepOf(end, s.name), s, `${s.name} was done, and somebody did it again`);
    assert.ok(end.steps.some((s) => s.attempts >= 2), "no step was repeated. Did the command really kill the worker?");
    assert.deepEqual(await deadLettersOf(id), []);
  });

  it("M4: survives a deployment", { timeout: 420_000 }, async (t) => {
    const [stop, start] = [command("WORKER_STOP_CMD"), command("WORKER_START_CMD")];
    if (!stop || !start) return t.skip("WORKER_STOP_CMD and WORKER_START_CMD are not set");
    const { id } = await upload("long");
    await working(id);
    const began = Date.now();
    await runCommand(stop);
    const took = Date.now() - began;
    const between = await getVideo(teacher, id);
    await runCommand(start);
    assert.ok(took < 35_000, `the worker needed ${took} ms to stop. After 30 s, Docker and Kubernetes kill it`);
    assert.ok(!between.steps.some((s) => s.status === "running"), "the worker left without giving its work back, so the next one has to wait until the old one counts as dead");
    const end = await settled(teacher, id, 360_000);
    assert.equal(end.status, "ready", JSON.stringify(end.failure));
    assert.deepEqual(await deadLettersOf(id), []);
  });
});

describe("a storage that is away", () => {
  it("M4: means waiting and trying again, then a dead letter, and never a lost video", { timeout: 600_000 }, async (t) => {
    const [stop, start] = [command("STORAGE_STOP_CMD"), command("STORAGE_START_CMD")];
    if (!stop || !start) return t.skip("STORAGE_STOP_CMD and STORAGE_START_CMD are not set");
    const { id } = await upload("long");
    await working(id);
    await runCommand(stop);
    try {
      const [d] = await waitFor(async () => { const all = await deadLettersOf(id); return all.length > 0 && all; }, { timeoutMs: 240_000, intervalMs: 500, what: "a dead letter after the last attempt" });
      assert.equal(d!.reason, "retries_exhausted");
      assert.equal(d!.attempts, 4, "the first attempt, and one for each of the three delays in RETRY_DELAYS_MS");
      const v = await getVideo(teacher, id);
      assert.deepEqual([v.status, v.failure], ["processing", null], "the video is fine. It is the storage that is not");
      assert.equal(stepOf(v, d!.step!).status, "failed");
      expectStatus(await api.get("/courses"), 200);
    } finally { await runCommand(start); }
    const end = await waitFor(async () => {
      for (const x of (await deadLettersOf(id)).filter((y) => !y.replayed_at)) await operator.post(`/dead-letters/${x.id}/replay`);
      const v = await getVideo(teacher, id);
      return v.status !== "processing" && v;
    }, { timeoutMs: 300_000, intervalMs: 1000, what: "the video after the replay" });
    assert.equal(end.status, "ready");
    await sleep(1000);
    assert.ok((await deadLettersOf(id)).every((x) => x.replayed_at));
  });
});
