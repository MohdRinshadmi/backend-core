/** Milestone M6: thousands of players report every five seconds. PostgreSQL hears about it much less often. Only this file reports progress. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, expectInvalid, expectProblem, expectStatus, metricSum, parsePrometheus, requireService, scrapeMetrics, sleep, statusCounts, uniq, waitFor, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { BUFFER_MAX, command, crowd, enroll, expectFields, FLUSH_MS, inGroups, newPerson, newPublished, ok, play, PROGRESS_FIELDS, runCommand, type Person, type Progress, type Published } from "./helpers.ts";

let p: Published;
before(async () => { await requireService(); p = await newPublished("sample"); }); // 12 seconds
const learner = async (): Promise<Person> => { const x = await newPerson("Lena Learner"); expectStatus(await enroll(x, p.course.id), 201); return x; };
const path = () => `/lessons/${p.lesson.id}/progress`;
const report = (who: Person, position_seconds: number, watched: unknown[], sequence = 1, session_id = "session-one") => who.put(path(), { session_id, sequence, position_seconds, watched });
const read = async (who: Person): Promise<Progress> => ok(await who.get<Progress>(path()));
const flushed = () => sleep(FLUSH_MS * 2 + 500);

describe("reports", () => {
  it("M6: can be read at once, and count every second only once", async () => {
    const who = await learner();
    const zero = await read(who);
    expectFields(zero, PROGRESS_FIELDS);
    assert.deepEqual(zero, { lesson_id: p.lesson.id, position_seconds: 0, watched_seconds: 0, completed: false, updated_at: null });
    expectStatus(await report(who, 4, [[0, 4]], 1), 204);
    assert.deepEqual([(await read(who)).position_seconds, (await read(who)).watched_seconds], [4, 4]);
    expectStatus(await report(who, 6, [[2, 6], [3, 5]], 2), 204);
    const now = await read(who);
    assert.deepEqual([now.position_seconds, now.watched_seconds, now.completed], [6, 6, false]);
    assert.ok(now.updated_at);
    await flushed();
    const after = await read(who);
    assert.deepEqual([after.position_seconds, after.watched_seconds, after.completed], [6, 6, false], "something changed on the way to PostgreSQL");
    expectStatus(await report(who, 8, [[6, 8]], 3), 204);
    assert.equal((await read(who)).watched_seconds, 8, "the part in Redis replaced the part in PostgreSQL");
  });

  it("M6: complete a lesson when 90% was watched, and not when somebody jumps to the end", async () => {
    const who = await learner();
    expectStatus(await report(who, 12, [[11, 12]], 1), 204);
    assert.deepEqual([(await read(who)).position_seconds, (await read(who)).completed], [12, false]);
    expectStatus(await report(who, 10, [[0, 10]], 2), 204);
    assert.equal((await read(who)).completed, true); // 11 of 12 seconds
    expectStatus(await report(who, 0, [], 3), 204);
    assert.deepEqual([(await read(who)).position_seconds, (await read(who)).completed], [0, true], "watching again takes nothing away");
    await flushed();
    const course = ok(await who.get(`/courses/${p.course.id}/progress`));
    expectFields(course, "course_id completed_lessons total_lessons lessons");
    assert.deepEqual([course.completed_lessons, course.total_lessons, course.lessons[0].completed, course.lessons[0].watched_seconds], [1, 1, true, 11]);
  });

  it("M6: that arrive too late do not move the position back, but still count", async () => {
    const who = await learner();
    expectStatus(await report(who, 9, [[6, 9]], 5), 204);
    expectStatus(await report(who, 3, [[0, 3]], 2), 204);
    assert.deepEqual([(await read(who)).position_seconds, (await read(who)).watched_seconds], [9, 6]);
    expectStatus(await report(who, 1, [[0, 1]], 0, "the-other-device"), 204);
    assert.equal((await read(who)).position_seconds, 1, "the device that reports last decides");
    await flushed();
    expectStatus(await report(who, 2, [], 3), 204); // the first device again, still an old number
    assert.equal((await read(who)).watched_seconds, 6);
  });

  it("M6: that come together or twice lose nothing", async () => {
    const who = await learner();
    const all = Array.from({ length: 12 }, (_, i) => i);
    const results = await burst(36, (i) => report(who, (i % 12) + 1, [[i % 12, (i % 12) + 1]], i % 12));
    assert.deepEqual(statusCounts(results), { "204": 36 });
    const now = await read(who);
    assert.deepEqual([now.watched_seconds, now.position_seconds], [all.length, 12], "two reports at the same moment: one of them got lost");
  });

  it("M6: are checked", async () => {
    const who = await learner();
    expectInvalid(await who.put(path(), { session_id: "short", sequence: -1, position_seconds: "4", watched: [[5, 2]], speed: 2 }), "session_id", "sequence", "position_seconds", "watched[0]", "speed");
    expectInvalid(await report(who, 14, [[0, 14]]), "position_seconds", "watched[0]"); // the video has 12 seconds, and one more is allowed
    expectInvalid(await report(who, 1, Array.from({ length: 51 }, () => [0, 1])), "watched");
    assert.equal((await read(who)).watched_seconds, 0);
    for (const stranger of [await newPerson(), p.teacher]) {
      expectProblem(await report(stranger, 1, [[0, 1]]), 403, "not_enrolled");
      expectProblem(await stranger.get(path()), 403, "not_enrolled");
    }
    expectProblem(await who.put(`/lessons/${uniq("none")}/progress`, { session_id: "session-one", sequence: 1, position_seconds: 1, watched: [] }), 404, "not_found");
    expectProblem(await api.put(path(), { json: {} }), 401, "unauthenticated");
  });
});

describe("saving", () => {
  it("M6: writes a few rows for hundreds of reports", async (t) => {
    const url = process.env.WORKER_METRICS_URL?.trim();
    if (!url) return t.skip("WORKER_METRICS_URL is not set");
    const rows = async () => { const res = await api.get(url); expectStatus(res, 200); return metricSum(parsePrometheus(res.text), "progress_rows_written_total"); };
    const events = async () => metricSum(await scrapeMetrics(), "progress_events_total");
    const who = await learner();
    expectStatus(await report(who, 1, [[0, 1]], 0), 204);
    await flushed();
    const [rows0, events0, began] = [await rows(), await events(), Date.now()];
    await inGroups(Array.from({ length: 400 }), 20, async (_, i) => expectStatus(await report(who, i % 12, [[0, 1]], i + 1), 204));
    await flushed();
    const [written, sent, took] = [(await rows()) - rows0, (await events()) - events0, Date.now() - began];
    t.diagnostic(`${sent} reports became ${written} rows in ${took} ms`);
    assert.equal(sent, 400, "somebody else reports progress right now, or BASE_URL points to a load balancer");
    assert.ok(written >= 1 && written <= Math.ceil(took / FLUSH_MS) + 1, `${written} rows for ${sent} reports of one person`);
  });
});

describe("too much at once", () => {
  it("M6: refuses progress before anything else suffers, and loses nothing that it accepted", { timeout: 180_000 }, async () => {
    const people = await crowd(Math.ceil(BUFFER_MAX * 1.6));
    await inGroups(people, 10, async (x) => expectStatus(await enroll(x, p.course.id), 201));
    const accepted = new Map<Person, number>();
    let refused: ApiResponse | undefined;
    for (let round = 1; round <= 6 && !refused; round++) {
      const [results, plays] = await Promise.all([
        burst(people.length, (i) => report(people[i]!, round, [[0, round]], round)),
        burst(20, (i) => people[i]!.post(`/lessons/${p.lesson.id}/playback`)),
      ]);
      assert.deepEqual(statusCounts(plays), { "201": 20 }, "people who want to watch wait for people who report");
      results.forEach((r, i) => {
        assert.equal(r.status, "fulfilled");
        const res = (r as PromiseFulfilledResult<ApiResponse>).value;
        expectStatus(res, 204, 503);
        if (res.status === 204) accepted.set(people[i]!, round); else refused = res;
      });
    }
    assert.ok(refused, `${people.length} people at once, and a buffer for ${BUFFER_MAX}, but nobody was refused`);
    expectProblem(refused, 503, "overloaded");
    assert.match(refused.headers.get("retry-after") ?? "", /^[1-9]\d*$/);
    await flushed();
    await inGroups([...accepted], 10, async ([who, round]) => assert.equal((await read(who)).watched_seconds, round, "an accepted report got lost"));
    await waitFor(async () => (await report(people.at(-1)!, 7, [[0, 7]], 50)).status === 204, { timeoutMs: FLUSH_MS * 3, intervalMs: 300, what: "room for new reports" });
  });

  it("M6: only progress needs Redis", { timeout: 180_000 }, async (t) => {
    const [stop, start] = [command("REDIS_STOP_CMD"), command("REDIS_START_CMD")];
    if (!stop || !start) return t.skip("REDIS_STOP_CMD and REDIS_START_CMD are not set");
    const who = await learner();
    await runCommand(stop);
    try {
      const res = await report(who, 1, [[0, 1]]);
      expectProblem(res, 503, "progress_unavailable");
      assert.ok(res.ms < 3000, "waits for a Redis that is not there");
      await play(who, p.lesson.id);
      expectStatus(await api.get("/courses"), 200);
      expectStatus(await enroll(await newPerson(), p.course.id), 201);
    } finally { await runCommand(start); }
    await waitFor(async () => (await report(who, 2, [[0, 2]], 2)).status === 204, { timeoutMs: 20_000, intervalMs: 500, what: "progress after Redis is back" });
  });
});
