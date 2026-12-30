/** Milestone M7: one number becomes two, in a table that is in use. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { before, describe, it } from "node:test";
import { promisify } from "node:util";
import { api, expectInvalid, expectStatus, requireService, sleep, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { indexed, inGroups, jobInput, newJob, newTeam, titles, type Job, type Range, type Team } from "./helpers.ts";

const run = promisify(exec);
const eur = (amount_minor: number) => ({ amount_minor, currency: "EUR" });
const range = (min_minor: number, max_minor = min_minor): Range => ({ min_minor, max_minor, currency: "EUR" });
before(() => requireService());

describe("old and new clients", () => {
  let t: Team;
  before(async () => { t = await newTeam(); });
  const get = async (id: string) => (await api.get<Job>(`/jobs/${id}`)).body;
  const money = (j: Job) => [j.salary, j.salary_range];

  it("M7: see the same salary", async () => {
    const [old, fresh, none] = [
      await newJob(t, { salary: eur(5_000_000) }), await newJob(t, { salary: undefined, salary_range: range(5_000_000, 7_000_000) }), await newJob(t, { salary: null }),
    ];
    assert.deepEqual(money(await get(old.id)), [eur(5_000_000), range(5_000_000)]);
    assert.deepEqual(money(await get(fresh.id)), [eur(5_000_000), range(5_000_000, 7_000_000)]);
    assert.deepEqual(money(await get(none.id)), [null, null]);
  });

  it("M7: can change it, each in their own way", async () => {
    const j = await newJob(t);
    const patch = async (json: object) => { const res = await t.admin.patch<Job>(`/jobs/${j.id}`, json); expectStatus(res, 200); return money(res.body); };
    assert.deepEqual(await patch({ salary_range: range(6_000_000, 8_000_000) }), [eur(6_000_000), range(6_000_000, 8_000_000)]);
    assert.deepEqual(await patch({ title: "Only the title" }), [eur(6_000_000), range(6_000_000, 8_000_000)], "an old client that changes the title must not lose the range");
    assert.deepEqual(await patch({ salary: eur(6_500_000) }), [eur(6_500_000), range(6_500_000)]);
    assert.deepEqual(await patch({ salary_range: null }), [null, null]);
  });

  it("M7: cannot send something that contradicts itself", async () => {
    const post = (fields: object) => t.admin.post(`/companies/${t.company.id}/jobs`, jobInput(fields));
    expectInvalid(await post({ salary: eur(1), salary_range: range(1, 2) }), "salary");
    expectInvalid(await post({ salary: undefined, salary_range: range(3, 2) }), "salary_range.max_minor");
  });

  it("M7: are found by the upper end", async () => {
    const own = await newTeam();
    await newJob(own, { title: "Wide", salary: undefined, salary_range: range(4_000_000, 9_000_000) });
    await newJob(own, { title: "Narrow", salary: undefined, salary_range: range(4_000_000, 5_000_000) });
    await indexed(own, 2, 15_000);
    assert.deepEqual(await titles({ company_id: own.company.id, salary_from: 8_000_000, currency: "EUR" }), ["Wide"]);
  });
});

describe("the change itself", () => {
  it("M7: happens under load, and nobody notices", { timeout: 1_800_000 }, async (ctx) => {
    const cmd = process.env.MIGRATION_CMD;
    if (!cmd) return ctx.skip("MIGRATION_CMD is not set. This test starts from the release before M7, see README.md");
    const t = await newTeam();
    const jobs = await inGroups(Array.from({ length: 100 }), 10, (_, i) => newJob(t, { title: `Job ${i}`, salary: i % 10 === 0 ? null : eur(4_000_000 + i) }));
    assert.ok(!("salary_range" in (await api.get<Job>(`/jobs/${jobs[0]!.id}`)).body), "the change has already happened. Start the release before M7 with a new database");
    const expected = new Map<string, number | null>(jobs.map((j) => [j.id, j.salary?.amount_minor ?? null]));

    // 50 requests per second: 4 of 5 read, and the others write in the way of an old client. Nobody waits for the answer before.
    let done = false;
    const problems: string[] = [];
    const running = new Set<Promise<void>>();
    const busy = new Set<string>();
    let sent = 0;
    const note = (what: string, request: Promise<ApiResponse>, then: (res: ApiResponse) => void = () => undefined) => {
      const p = request.then((res) => { if (res.status >= 300) problems.push(`${what}: ${res.status} ${res.text.slice(0, 200)}`); else then(res); }, (e: Error) => { problems.push(`${what}: ${e.message}`); }).finally(() => running.delete(p));
      running.add(p);
    };
    const traffic = (async () => {
      const start = Date.now();
      for (; !done; sent++) {
        await sleep(Math.max(0, start + sent * 20 - Date.now()));
        const j = jobs[Math.floor(Math.random() * jobs.length)]!;
        if (sent % 10 === 0) {
          const amount = 5_000_000 + sent;
          note("create", t.admin.post(`/companies/${t.company.id}/jobs`, jobInput({ salary: eur(amount) })), (res) => expected.set(res.body.id, amount));
        } else if (sent % 10 === 5 && !busy.has(j.id)) {
          const amount = 6_000_000 + sent;
          busy.add(j.id); // only one change at a time, so that we know the last one
          note("change", t.admin.patch(`/jobs/${j.id}`, { salary: eur(amount) }).finally(() => busy.delete(j.id)), () => expected.set(j.id, amount));
        } else note("read", api.get(sent % 2 ? `/jobs/${j.id}` : `/jobs?company_id=${t.company.id}&limit=20`));
      }
    })();
    try { await run(cmd, { timeout: 1_700_000, maxBuffer: 50_000_000 }); } finally { done = true; await traffic; await Promise.all(running); }

    ctx.diagnostic(`${sent} requests during the change`);
    assert.deepEqual(problems.slice(0, 5), [], `${problems.length} of ${sent} requests failed`);
    await inGroups([...expected], 20, async ([id, amount]) => {
      const j = (await t.admin.get<Job>(`/jobs/${id}`)).body;
      assert.deepEqual([j.salary, j.salary_range], amount === null ? [null, null] : [eur(amount), range(amount)], `job ${id}`);
    });
  });
});
