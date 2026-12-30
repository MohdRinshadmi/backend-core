/** Milestone M5: the CDN delivers the bytes, and still nobody watches without a right to do so. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, config, env, expectProblem, expectStatus, requireService, sleep } from "../../tools/acceptance-kit.ts";
import { enroll, expectFields, fetchFile, firstSegment, newLesson, newPerson, newPublished, ok, play, PLAYBACK_FIELDS, PLAYBACK_TTL, readMaster, readMedia, readyVideo, type Lesson, type Person, type Playback, type Published } from "./helpers.ts";

const WEB_ORIGIN = env("WEB_ORIGIN", "http://localhost:5173");
let p: Published, learner: Person, preview: Lesson;
before(async () => {
  await requireService();
  p = await newPublished("sample");
  preview = await newLesson(p.teacher, p.course.id, { title: "Preview", free_preview: true });
  [learner] = await Promise.all([newPerson("Lena Learner"), readyVideo(p.teacher, preview.id, "silent")]);
  expectStatus(await enroll(learner, p.course.id), 201);
});

describe("who may watch", () => {
  it("M5: learners, the instructor, and everybody a preview", async () => {
    const path = `/lessons/${p.lesson.id}/playback`;
    const res = await learner.post<Playback>(path);
    expectFields(ok(res, 201), PLAYBACK_FIELDS);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    assert.ok(Math.abs(Date.parse(res.body.expires_at) - Date.now() - PLAYBACK_TTL * 1000) < 3000);
    assert.equal((await play(p.teacher, p.lesson.id)).video_id, res.body.video_id);
    expectProblem(await (await newPerson()).post(path), 403, "not_enrolled");
    expectProblem(await api.post(path), 401, "unauthenticated");
    const anonymous = ok(await api.post<Playback>(`/lessons/${preview.id}/playback`), 201);
    assert.equal((await fetchFile(await firstSegment(anonymous))).status, 200);
    expectProblem(await api.post(`/lessons/${preview.id}/playback`, { token: "hello" }), 401, "unauthenticated"); // a wrong token is an error, also here
  });

  it("M5: nobody a draft or an empty lesson, and nobody after they cancelled", async () => {
    const empty = await newLesson(p.teacher, p.course.id, { title: "Coming soon" });
    expectProblem(await learner.post(`/lessons/${empty.id}/playback`), 409, "video_not_ready");
    const gone = await newPerson();
    const { id } = ok(await enroll(gone, p.course.id), 201);
    await play(gone, p.lesson.id);
    expectStatus(await gone.delete(`/enrollments/${id}`), 204);
    expectProblem(await gone.post(`/lessons/${p.lesson.id}/playback`), 403, "not_enrolled");
  });
});

describe("what the player gets", () => {
  it("M5: three renditions that fit together", async () => {
    const master = await readMaster((await play(learner, p.lesson.id)).manifest_url);
    const byHeight = [...master].sort((a, b) => a.height - b.height);
    assert.deepEqual(byHeight.map((r) => [r.width, r.height]), [[640, 360], [960, 540], [1280, 720]]);
    assert.ok(byHeight[0]!.bandwidth < byHeight[2]!.bandwidth, "BANDWIDTH must be measured, and not the same everywhere");
    const media = await Promise.all(byHeight.map((r) => readMedia(r.url)));
    for (const m of media) {
      assert.ok(m.vod && m.ended, "a finished video needs PLAYLIST-TYPE:VOD and ENDLIST");
      const total = m.segments.reduce((sum, s) => sum + s.seconds, 0);
      assert.ok(Math.abs(total - 12) < 0.5, `the segments have ${total} seconds, and the video 12`);
      assert.ok(m.segments.length >= 2 && m.segments.every((s) => s.seconds <= 6.5 && Math.round(s.seconds) <= m.target));
      // A player changes the rendition between two segments. This works only if all are cut at the same moments.
      assert.deepEqual(m.segments.map((s) => s.seconds.toFixed(1)), media[0]!.segments.map((s) => s.seconds.toFixed(1)));
    }
  });

  it("M5: segments that every cache may keep for a year", async () => {
    const m = await readMedia((await readMaster((await play(learner, p.lesson.id)).manifest_url))[0]!.url);
    if (m.init) assert.equal((await fetchFile(m.init)).bytes.toString("latin1", 4, 8), "ftyp");
    const { url } = m.segments[0]!;
    const first = await fetchFile(url);
    assert.equal(first.status, 200);
    assert.ok(m.init || first.bytes[0] === 0x47, "this is neither MPEG-TS nor MP4");
    const cache = first.headers.get("cache-control") ?? "";
    for (const part of ["public", "max-age=31536000", "immutable"]) assert.ok(cache.includes(part), `Cache-Control: ${cache}`);
    assert.ok(first.headers.get("etag"));
    const part = await fetchFile(url, { range: "bytes=100-199" });
    assert.deepEqual([part.status, part.bytes.length], [206, 100]);
    assert.ok(part.bytes.equals(first.bytes.subarray(100, 200)));
  });

  it("M5: a poster", async () => {
    const poster = await fetchFile((await play(learner, p.lesson.id)).poster_url);
    assert.deepEqual([poster.status, poster.headers.get("content-type"), poster.bytes.readUInt16BE(0)], [200, "image/jpeg", 0xffd8]);
  });
});

describe("the CDN", () => {
  it("M5: keeps one copy for all people, although every address is signed", async () => {
    const other = await newPerson();
    expectStatus(await enroll(other, p.course.id), 201);
    const mine = await firstSegment(await play(learner, p.lesson.id));
    const one = await fetchFile(mine);
    await sleep(1100); // signatures usually contain seconds
    const theirs = await firstSegment(await play(other, p.lesson.id));
    assert.notEqual(mine, theirs, "two people got the same address");
    const two = await fetchFile(theirs);
    assert.equal(two.status, 200);
    assert.equal(two.headers.get("x-cache"), "HIT", "the signature is part of the key of the cache, so everybody loads from the storage");
    assert.ok(one.bytes.equals(two.bytes));
  });

  it("M5: is the only way to the files", async () => {
    const url = new URL(await firstSegment(await play(learner, p.lesson.id)));
    assert.notEqual(url.origin, new URL(config.baseUrl).origin);
    expectStatus(await api.get(url.pathname + url.search), 404);
  });

  it("M5: lets only our web app read the files", async () => {
    const { manifest_url } = await play(learner, p.lesson.id);
    for (const url of [manifest_url, await firstSegment(await play(learner, p.lesson.id))]) {
      assert.equal((await fetchFile(url, { origin: WEB_ORIGIN })).headers.get("access-control-allow-origin"), WEB_ORIGIN, url);
      const evil = (await fetchFile(url, { origin: "https://evil.example" })).headers.get("access-control-allow-origin");
      assert.ok(evil !== "*" && evil !== "https://evil.example", "this allows every page to read our videos");
    }
  });
});

describe("signatures", () => {
  /** Parts of an address that look like a signature or a hash: long, and without a meaning for people. */
  const tokens = (url: string) => [...new Set(url.slice(new URL(url).origin.length).match(/[A-Za-z0-9_-]{20,}/g) ?? [])];

  it("M5: cannot be changed or left out", async () => {
    const { manifest_url } = await play(learner, p.lesson.id);
    for (const url of [manifest_url, await firstSegment(await play(learner, p.lesson.id))]) {
      assert.equal((await fetchFile(url)).status, 200); // from now on, the segment is in the cache
      assert.ok(tokens(url).length > 0, `where is the signature in ${url}?`);
      for (const token of tokens(url)) {
        const k = Math.floor(token.length / 2);
        const status = (await fetchFile(url.replace(token, token.slice(0, k) + (token[k] === "A" ? "B" : "A") + token.slice(k + 1)))).status;
        assert.ok([403, 404].includes(status), `a changed address gave ${status}`);
      }
      const { origin, pathname, search } = new URL(url);
      if (search) assert.equal((await fetchFile(origin + pathname)).status, 403, "without a signature");
    }
  });

  it("M5: open one video, and no other one", async () => {
    const other = await newPublished("silent");
    const [a, b] = [await firstSegment(await play(learner, p.lesson.id)), await firstSegment(await play(other.teacher, other.lesson.id))];
    const secret = await fetchFile(b);
    assert.equal(secret.status, 200);
    // We do not know where the signature is. So take the address of B, and put in every part of A, one after the other.
    const [ua, ub] = [new URL(a), new URL(b)];
    const [pa, pb] = [ua.pathname.split("/"), ub.pathname.split("/")];
    const mixed = new Set([ub.origin + ub.pathname + ua.search, ...pb.map((_, i) => ub.origin + pb.map((x, k) => (k === i ? pa[i] ?? x : x)).join("/") + ub.search)]);
    for (const url of mixed) {
      if (url === a || url === b) continue;
      const res = await fetchFile(url);
      assert.notEqual(res.status, 200, `the signature of one video opened another one: ${url}`);
    }
  });

  it("M5: end, also for files that are in the cache", { timeout: (PLAYBACK_TTL + 60) * 1000 }, async () => {
    const playback = await play(learner, p.lesson.id);
    const rendition = (await readMaster(playback.manifest_url))[0]!.url;
    const segment = (await readMedia(rendition)).segments[0]!.url;
    for (let i = 0; i < 2; i++) assert.equal((await fetchFile(segment)).status, 200);
    await sleep((PLAYBACK_TTL + 2) * 1000);
    for (const url of [playback.manifest_url, rendition, segment, playback.poster_url]) assert.equal((await fetchFile(url)).status, 403, `still open: ${url}`);
    assert.equal((await fetchFile(await firstSegment(await play(learner, p.lesson.id)))).status, 200);
  });
});
