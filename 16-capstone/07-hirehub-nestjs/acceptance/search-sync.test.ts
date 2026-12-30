/** Milestone M5: a second copy of the data that stays right. Needs OpenSearch and the worker. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { before, describe, it } from "node:test";
import { promisify } from "node:util";
import { api, collectPages, expectInvalid, expectProblem, expectStatus, requireService, sleep, waitFor } from "../../tools/acceptance-kit.ts";
import {
  apply, closeJob, expectFields, FRESH_MS, inGroups, indexed, JOB_FIELDS, newDraft, newJob, newPerson, newTeam, search, searchPath, SEARCH_FIELDS, titles, type Job, type SearchPage, type Team,
} from "./helpers.ts";

const run = promisify(exec);
before(() => requireService());
const counts = (list: { value: string; count: number }[]) => Object.fromEntries(list.map((f) => [f.value, f.count]));

describe("the index follows the database", () => {
  it("M5: a job appears when it is published, and disappears when it is closed", async () => {
    const t = await newTeam();
    await newDraft(t, { title: "Secret draft" });
    const job = await newJob(t);
    await indexed(t, 1);
    const page = await search({ company_id: t.company.id });
    expectFields(page, SEARCH_FIELDS);
    expectFields(page.data[0], JOB_FIELDS, "salary_range");
    assert.deepEqual(page.data, [(await api.get<Job>(`/jobs/${job.id}`)).body]);
    await closeJob(t, job.id);
    await indexed(t, 0);
  });

  it("M5: the last change wins, no matter in which order the events are handled", { timeout: 60_000 }, async () => {
    const t = await newTeam();
    const jobs = await Promise.all([1, 2, 3].map((n) => newJob(t, { title: `Job ${n}` })));
    await Promise.all(jobs.map(async (j) => {
      for (let i = 0; i < 5; i++) await Promise.all(Array.from({ length: 6 }, (_, k) => t.admin.patch(`/jobs/${j.id}`, { title: `Change ${i}-${k}` })));
    }));
    await sleep(FRESH_MS);
    const truth = await Promise.all(jobs.map(async (j) => (await api.get<Job>(`/jobs/${j.id}`)).body));
    assert.ok(truth.every((j) => j.version >= 31), "each change should increase the version by one");
    const found = (await search({ company_id: t.company.id })).data;
    for (const j of truth) assert.deepEqual(found.find((f) => f.id === j.id), j);
  });

  it("M5: a job that is changed and closed at the same moment stays closed", { timeout: 60_000 }, async () => {
    const t = await newTeam();
    await inGroups(Array.from({ length: 10 }), 5, async () => {
      const j = await newJob(t);
      await Promise.all([t.admin.patch(`/jobs/${j.id}`, { title: "Late change" }), closeJob(t, j.id), t.admin.patch(`/jobs/${j.id}`, { title: "Later change" })]);
    });
    await sleep(FRESH_MS);
    assert.equal((await search({ company_id: t.company.id })).total, 0, "an old event has brought a closed job back");
  });

  it("M5: old events do not bring anything back", { timeout: 120_000 }, async (ctx) => {
    const cmd = process.env.REPLAY_CMD;
    if (!cmd) return ctx.skip("REPLAY_CMD is not set");
    const t = await newTeam();
    const [gone, stays] = [await newJob(t), await newJob(t)];
    await t.admin.patch(`/jobs/${stays.id}`, { title: "Newest title" });
    await closeJob(t, gone.id);
    await indexed(t, 1);
    await run(cmd, { timeout: 60_000 });
    for (let i = 0; i < 20; i++) { assert.deepEqual(await titles({ company_id: t.company.id }), ["Newest title"]); await sleep(500); }
  });
});

describe("finding", () => {
  let t: Team;
  before(async () => {
    t = await newTeam();
    const make = (title: string, fields: object = {}) => newJob(t, { title, description: "A job.", skills: [], ...fields });
    await Promise.all([
      make("JavaScript Developer", { remote: "remote", skills: ["react"], salary: { amount_minor: 7_000_000, currency: "EUR" } }),
      make("Java Developer", { remote: "onsite", skills: ["spring"], salary: { amount_minor: 6_000_000, currency: "EUR" } }),
      make("Café Manager", { remote: "onsite", employment_type: "part_time", location: { city: "Zürich", country: "CH" }, salary: { amount_minor: 9_000_000, currency: "CHF" } }),
      make("Nurse", { remote: "onsite", employment_type: "part_time", salary: null }),
      make("Platform Engineer", { remote: "hybrid", skills: ["kubernetes", "react"], location: { city: "Hamburg", country: "DE" }, salary: { amount_minor: 8_000_000, currency: "EUR" } }),
    ]);
    await indexed(t, 5, 15_000);
  });
  const find = (params: Record<string, string | number | string[]>) => titles({ company_id: t.company.id, ...params });

  it("M5: understands short forms, accents, plurals and mistakes", async () => {
    const cases: [string, string[]][] = [
      ["js", ["JavaScript Developer"]], ["javascript", ["JavaScript Developer"]], ["java", ["Java Developer"]], ["cafe", ["Café Manager"]], ["CAFÉ", ["Café Manager"]],
      ["nurses", ["Nurse"]], ["k8s", ["Platform Engineer"]], ["javascrpt", ["JavaScript Developer"]], ["zebra", []],
    ];
    for (const [q, expected] of cases) assert.deepEqual(await find({ q }), expected, `q=${q}`);
  });

  it("M5: filters, and combines filters", async () => {
    assert.deepEqual(await find({ remote: "onsite" }), ["Café Manager", "Java Developer", "Nurse"]);
    assert.deepEqual(await find({ remote: ["remote", "hybrid"] }), ["JavaScript Developer", "Platform Engineer"]);
    assert.deepEqual(await find({ remote: "onsite", employment_type: "part_time" }), ["Café Manager", "Nurse"]);
    assert.deepEqual(await find({ skill: "react", q: "engineer platform" }), ["Platform Engineer"]);
    assert.deepEqual(await find({ city: "zurich" }), ["Café Manager"]);
    assert.deepEqual(await find({ country: "CH" }), ["Café Manager"]);
    assert.deepEqual(await find({ salary_from: 7_000_000, currency: "EUR" }), ["JavaScript Developer", "Platform Engineer"]);
    assert.deepEqual(await find({ salary_from: 9_000_000, currency: "CHF" }), ["Café Manager"]);
  });

  it("M5: counts facets as if their own filter were not set", async () => {
    const all = await search({ company_id: t.company.id });
    assert.deepEqual(counts(all.facets.remote), { onsite: 3, remote: 1, hybrid: 1 });
    assert.deepEqual(counts(all.facets.skills), { react: 2, spring: 1, kubernetes: 1 });
    const clicked = await search({ company_id: t.company.id, remote: "onsite" });
    assert.equal(clicked.total, 3);
    assert.deepEqual(counts(clicked.facets.remote), { onsite: 3, remote: 1, hybrid: 1 }, "after a click, the other choices must still show their numbers");
    assert.deepEqual(counts(clicked.facets.employment_type), { part_time: 2, full_time: 1 });
  });

  it("M5: treats the input as text and not as a query language", async () => {
    for (const q of ["*", "title:java", 'java" OR "1', "/.*/", "((((", "java AND NOT developer~", "\\", "🦄", "a".repeat(200)]) {
      expectStatus(await api.get(searchPath({ company_id: t.company.id, q })), 200);
    }
    assert.deepEqual(await find({ q: "*" }), []);
    expectInvalid(await api.get(searchPath({ q: "a".repeat(201), remote: "sometimes", country: "Germany", limit: 101 })), "q", "remote", "country", "limit");
    expectInvalid(await api.get("/search/jobs?salary_from=1"), "currency");
    expectProblem(await api.get("/search/jobs?department=sales"), 422, "unsupported_filter");
    expectProblem(await api.get("/search/jobs?cursor=made-up"), 422, "invalid_cursor");
  });
});

describe("pages", () => {
  it("M5: contain every result once, newest first", { timeout: 60_000 }, async () => {
    const t = await newTeam();
    const made = await inGroups(Array.from({ length: 25 }), 1, (_, i) => newJob(t, { title: `Tester ${i}` }));
    await indexed(t, 25, 15_000);
    const newest = await collectPages<Job>(searchPath({ company_id: t.company.id, sort: "newest", limit: 10 }));
    assert.deepEqual(newest.map((j) => j.id), made.map((j) => j.id).reverse());
    // All have nearly the same score, so the order needs a second criterion.
    const relevant = await collectPages<Job>(searchPath({ company_id: t.company.id, q: "tester", limit: 7 }));
    assert.equal(new Set(relevant.map((j) => j.id)).size, 25);
    assert.equal(relevant.length, 25);
  });
});

describe("operating the index", () => {
  it("M5: can be built anew without a failed search and without a lost change", { timeout: 300_000 }, async (ctx) => {
    const cmd = process.env.REINDEX_CMD;
    if (!cmd) return ctx.skip("REINDEX_CMD is not set");
    const t = await newTeam();
    const jobs = await inGroups(Array.from({ length: 20 }), 5, (_, i) => newJob(t, { title: `Stable ${i}` }));
    await indexed(t, 20, 15_000);
    let done = false;
    const failures: string[] = [];
    const searching = (async () => {
      while (!done) {
        const res = await api.get<SearchPage>(searchPath({ company_id: t.company.id, q: "stable", limit: 1 })).catch((e: Error) => e.message);
        if (typeof res === "string" || res.status !== 200 || res.body.total < 10) failures.push(typeof res === "string" ? res : `${res.status}, total ${res.body.total}`);
        await sleep(20);
      }
    })();
    const changing = (async () => {
      for (const [i, j] of jobs.entries()) { if (i % 2) await closeJob(t, j.id); else await t.admin.patch(`/jobs/${j.id}`, { title: `Stable and new ${i}` }); await sleep(100); }
    })();
    await run(cmd, { timeout: 240_000 }).finally(() => { done = true; });
    await Promise.all([searching, changing]);
    assert.deepEqual(failures.slice(0, 5), [], `${failures.length} searches failed`);
    await indexed(t, 10, 15_000);
    const found = await collectPages<Job>(searchPath({ company_id: t.company.id, sort: "newest" }));
    assert.ok(found.every((j) => j.title.startsWith("Stable and new")), "a change during the rebuild got lost");
  });

  it("M5: may be down, and the rest works", { timeout: 300_000 }, async (ctx) => {
    const [stop, start] = [process.env.SEARCH_STOP_CMD, process.env.SEARCH_START_CMD];
    if (!stop || !start) return ctx.skip("SEARCH_STOP_CMD and SEARCH_START_CMD are not set");
    const [t, p] = [await newTeam(), await newPerson()];
    await run(stop, { timeout: 120_000 });
    let job: Job;
    try {
      const res = await api.get(searchPath({ q: "java" }));
      expectProblem(res, 503, "search_unavailable");
      assert.ok(Number(res.headers.get("retry-after")) > 0);
      assert.ok(res.ms < 5000, `the answer took ${Math.round(res.ms)} ms`);
      job = await newJob(t, { title: "Published in the dark" });
      await apply(p, job.id);
      expectStatus(await api.get("/readyz"), 200);
      assert.equal((await api.get(`/jobs?company_id=${t.company.id}`)).body.data.length, 1);
    } finally {
      await run(start, { timeout: 180_000 });
    }
    await waitFor(async () => (await api.get(searchPath({ company_id: t.company.id }))).body.total === 1, { timeoutMs: 120_000, intervalMs: 1000, what: "the missed job to appear" });
  });
});
