/** Milestone M4: applications, and news about them that are never lost and never doubled. Needs the worker. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { before, describe, it } from "node:test";
import { promisify } from "node:util";
import { burst, expectInvalid, expectProblem, expectStatus, mailpit, requireService, sleep, statusCounts, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  APPLICATION_FIELDS, applicationInput, apply, closeJob, decide, expectFields, inGroups, newDraft, newJob, newPerson, newTeam, notifications, NOTIFICATION_FIELDS, people, settledNotifications,
  tryApply, type Application, type Job, type Person, type Status, type Team,
} from "./helpers.ts";

const run = promisify(exec);
let t: Team;
let job: Job;
before(async () => { await requireService(); t = await newTeam(); job = await newJob(t); });

describe("applying", () => {
  it("M4: works once for each person and job, also after a double click", async () => {
    const p = await newPerson();
    assert.deepEqual(statusCounts(await burst(10, () => tryApply(p, job.id))), { "201": 1, "409": 9 });
    const res = await tryApply(p, job.id);
    expectProblem(res, 409, "already_applied");
    const mine = await p.all<Application>("/me/applications");
    assert.equal(mine.length, 1);
    expectFields(mine[0], APPLICATION_FIELDS);
    assert.deepEqual([mine[0]!.status, mine[0]!.candidate.id, mine[0]!.job], ["submitted", p.id, { id: job.id, title: job.title }]);
    // Nine attempts were rolled back. Their events must be gone, too.
    assert.equal((await settledNotifications(p, 1)).length, 1);
  });

  it("M4: can be repeated with the same key", async () => {
    const p = await newPerson();
    const idempotencyKey = uniq("key");
    const first = await tryApply(p, job.id, { idempotencyKey });
    expectStatus(first, 201);
    const again = await tryApply(p, job.id, { idempotencyKey });
    expectStatus(again, 201);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    assert.deepEqual(again.body, first.body);
    expectProblem(await p.post(`/jobs/${job.id}/applications`, applicationInput({ cover_letter: "Another text" }), { idempotencyKey }), 422, "idempotency_key_reused");
  });

  it("M4: needs a job that is open", async () => {
    const p = await newPerson();
    const [draft, closed] = [await newDraft(t), await newJob(t)];
    await closeJob(t, closed.id);
    expectProblem(await tryApply(p, draft.id), 404, "not_found");
    expectProblem(await tryApply(p, closed.id), 409, "job_closed");
    expectInvalid(await p.post(`/jobs/${job.id}/applications`, { cover_letter: "", salary_expectation: { amount_minor: -1, currency: "EUR" } }), "cover_letter", "salary_expectation.amount_minor");
  });
});

describe("deciding", () => {
  it("M4: follows the table, and every other step is refused", async () => {
    const steps: Record<string, Status[]> = { submitted: ["in_review", "rejected"], in_review: ["interview", "rejected"], interview: ["offer", "rejected"], offer: ["hired", "rejected"], hired: [], rejected: [], withdrawn: [] };
    const way: Record<string, Status[]> = { submitted: [], in_review: ["in_review"], interview: ["in_review", "interview"], offer: ["in_review", "interview", "offer"], hired: ["in_review", "interview", "offer", "hired"], rejected: ["rejected"] };
    const all: Status[] = ["in_review", "interview", "offer", "hired", "rejected"];
    await inGroups(Object.keys(way), 3, async (from) => {
      const a = await apply(await newPerson(), job.id);
      for (const s of way[from]!) expectStatus(await decide(t.admin, a.id, s), 200);
      for (const to of all.filter((s) => s !== from && !steps[from]!.includes(s))) expectProblem(await decide(t.admin, a.id, to), 409, "invalid_transition");
      if (from !== "submitted") expectStatus(await decide(t.admin, a.id, from as Status), 200); // again is harmless
    });
  });

  it("M4: has one winner if two people decide at once", async () => {
    await inGroups(Array.from({ length: 6 }), 3, async () => {
      const p = await newPerson();
      const a = await apply(p, job.id);
      const [yes, no] = await Promise.all([decide(t.admin, a.id, "in_review"), p.post<Application>(`/applications/${a.id}/withdraw`)]);
      // Both may succeed, but only in this order: in_review, then withdrawn.
      expectStatus(no, 200);
      if (yes.status !== 200) expectProblem(yes, 409, "invalid_transition");
      assert.equal((await p.get<Application>(`/applications/${a.id}`)).body.status, "withdrawn", "a decision has overwritten the withdrawal");
      expectProblem(await decide(t.admin, a.id, "in_review"), 409, "invalid_transition");
    });
  });
});

describe("notifications", () => {
  it("M4: tell the whole story, in the order in which it happened", async () => {
    const [p, stranger] = await people(2);
    const a = await apply(p!, job.id);
    for (const s of ["in_review", "interview", "interview", "offer"] as const) expectStatus(await decide(t.admin, a.id, s), 200);
    const list = await settledNotifications(p!, 4);
    for (const n of list) { expectFields(n, NOTIFICATION_FIELDS); assert.equal(n.application_id, a.id); }
    assert.deepEqual(list.map((n) => [n.type, n.status]), [
      ["application_status_changed", "offer"], ["application_status_changed", "interview"], ["application_status_changed", "in_review"], ["application_received", "submitted"],
    ]);
    assert.deepEqual(await notifications(stranger!), []);
  });

  it("M4: also go out by email, but only to verified addresses", async () => {
    const [verified, unverified] = await Promise.all([newPerson(), newPerson({ verified: false })]);
    await Promise.all([apply(unverified, job.id), apply(verified, job.id)]);
    await mailpit.waitFor(verified.email, 1, 20_000);
    assert.equal((await settledNotifications(unverified, 1)).length, 1);
    await assert.rejects(mailpit.waitFor(unverified.email, 1, 2000), "somebody else may own this address");
  });

  it("M4: survive a worker that dies in the middle", { timeout: 180_000 }, async (ctx) => {
    const cmd = process.env.WORKER_KILL_CMD;
    if (!cmd) return ctx.skip("WORKER_KILL_CMD is not set");
    const jobs = await inGroups(Array.from({ length: 10 }), 5, () => newJob(t));
    const crowd = await people(10);
    let done = false;
    const applying = Promise.all(crowd.map(async (p) => { for (const j of jobs) await apply(p, j.id); })).finally(() => { done = true; });
    for (let i = 0; i < 3 || !done; i++) { await run(cmd, { timeout: 60_000 }); await sleep(300); }
    await applying;
    await inGroups(crowd, 5, async (p) => {
      const list = await settledNotifications(p, jobs.length, 60_000);
      assert.deepEqual(list.map((n) => n.job.id).sort(), jobs.map((j) => j.id).sort(), "events were lost or handled twice");
      await mailpit.waitFor(p.email, jobs.length, 60_000);
    });
  });

  it("M4: are not repeated when old events are published again", { timeout: 120_000 }, async (ctx) => {
    const cmd = process.env.REPLAY_CMD;
    if (!cmd) return ctx.skip("REPLAY_CMD is not set");
    const p: Person = await newPerson();
    const a = await apply(p, job.id);
    expectStatus(await decide(t.admin, a.id, "rejected"), 200);
    const before = await settledNotifications(p, 2);
    await run(cmd, { timeout: 60_000 });
    // A new event shows when the worker has handled everything before it.
    const marker = await newPerson();
    await apply(marker, job.id);
    await waitFor(async () => (await notifications(marker)).length === 1, { timeoutMs: 60_000, what: "the worker to finish the repeated events" });
    await sleep(2000);
    assert.deepEqual(await notifications(p), before);
  });
});
