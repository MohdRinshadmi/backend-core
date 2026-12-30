/** Milestone M3: rights that depend on company, department and role. The tests marked M4 need applications. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, expectInvalid, expectProblem, expectStatus, requireService, type ApiResponse } from "../../tools/acceptance-kit.ts";
import {
  addMember, apply, APPLICATION_FIELDS, closeJob, decide, expectFields, jobInput, newDraft, newJob, newPerson, newTeam, type Application, type Caller, type Job, type Person, type Team,
} from "./helpers.ts";

let t: Team;
let actors: Record<"admin" | "recruiter" | "viewer" | "other_department" | "other_company" | "candidate", Person>;
before(async () => {
  await requireService();
  const [team, foreign, candidate] = await Promise.all([newTeam(), newTeam(), newPerson()]);
  t = team;
  const [recruiter, viewer, other_department] = await Promise.all([addMember(t, "recruiter", ["engineering"]), addMember(t, "viewer", ["engineering"]), addMember(t, "recruiter", ["sales"])]);
  actors = { admin: t.admin, recruiter, viewer, other_department, other_company: foreign.admin, candidate };
});

/** Every cell of the table in openapi.yaml: admin, recruiter, viewer, other department, other company, candidate. */
async function expectRow(what: string, expected: number[], act: (who: Caller) => Promise<ApiResponse>): Promise<void> {
  const names = Object.keys(actors) as (keyof typeof actors)[];
  const got = await Promise.all(names.map((n) => act(actors[n])));
  assert.deepEqual(Object.fromEntries(names.map((n, i) => [n, got[i]!.status])), Object.fromEntries(names.map((n, i) => [n, expected[i]])), what);
  for (const res of got) if (res.status === 403) expectProblem(res, 403, "not_allowed"); else if (res.status === 404) expectProblem(res, 404, "not_found");
}

describe("the table of rights", () => {
  it("M3: holds for every kind of caller and every action on jobs", async () => {
    const [draft, published] = [await newDraft(t), await newJob(t)];
    const jobs = `/companies/${t.company.id}/jobs`;
    await expectRow("see a draft", [200, 200, 200, 404, 404, 404], (w) => w.get(`/jobs/${draft.id}`));
    await expectRow("see a published job", [200, 200, 200, 200, 200, 200], (w) => w.get(`/jobs/${published.id}`));
    await expectRow("create a job", [201, 201, 403, 403, 403, 403], (w) => w.post(jobs, jobInput()));
    await expectRow("change a draft", [200, 200, 403, 404, 404, 404], (w) => w.patch(`/jobs/${draft.id}`, { title: "New" }));
    await expectRow("change a published job", [200, 200, 403, 403, 403, 403], (w) => w.patch(`/jobs/${published.id}`, { title: "New" }));
    await expectRow("publish a draft", [200, 200, 403, 404, 404, 404], async (w) => w.post(`/jobs/${(await newDraft(t)).id}/publish`));
    await expectRow("close a job", [200, 200, 403, 403, 403, 403], async (w) => w.post(`/jobs/${(await newJob(t)).id}/close`));
    await expectRow("list the members", [200, 403, 403, 403, 403, 403], (w) => w.get(`/companies/${t.company.id}/members`));
    await expectRow("list the jobs of a company", [200, 200, 200, 200, 403, 403], (w) => w.get(jobs));
  });

  it("M3: holds without a token", async () => {
    const [draft, published] = [await newDraft(t), await newJob(t)];
    expectStatus(await api.get(`/jobs/${published.id}`), 200);
    expectProblem(await api.get(`/jobs/${draft.id}`), 404, "not_found");
    for (const res of [
      await api.patch(`/jobs/${published.id}`, { json: { title: "x" } }), await api.post(`/jobs/${published.id}/close`), await api.get(`/jobs/${published.id}/applications`),
      await api.get(`/companies/${t.company.id}/members`), await api.post(`/companies/${t.company.id}/jobs`, { json: jobInput() }),
    ]) expectProblem(res, 401, "unauthenticated");
    // A wrong token is an error and not "nobody".
    expectProblem(await api.get(`/jobs/${published.id}`, { token: "wrong" }), 401, "unauthenticated");
  });

  it("M4: holds for applications", async () => {
    const job = await newJob(t);
    const applicant = await newPerson({ name: "Alex Applicant" });
    const a = await apply(applicant, job.id);
    expectStatus(await decide(t.admin, a.id, "in_review"), 200);
    await expectRow("list applications", [200, 200, 200, 403, 403, 403], (w) => w.get(`/jobs/${job.id}/applications`));
    await expectRow("see an application", [200, 200, 200, 404, 404, 404], (w) => w.get(`/applications/${a.id}`));
    await expectRow("decide", [200, 200, 403, 404, 404, 404], (w) => decide(w, a.id, "in_review"));
    await expectRow("withdraw for somebody else", [403, 403, 403, 404, 404, 404], (w) => w.post(`/applications/${a.id}/withdraw`));
  });
});

describe("attributes", () => {
  it("M3: are read from the database, so a change counts at once", async () => {
    const p = await addMember(t, "recruiter", ["engineering"]);
    const draft = await newDraft(t);
    const member = `/companies/${t.company.id}/members/${p.id}`;
    await p.token(); // the same token all the time
    expectStatus(await p.get(`/jobs/${draft.id}`), 200);
    expectStatus(await t.admin.put(member, { role: "recruiter", departments: ["sales"] }), 200);
    expectProblem(await p.get(`/jobs/${draft.id}`), 404, "not_found");
    expectStatus(await t.admin.put(member, { role: "company_admin", departments: [] }), 200);
    expectStatus(await p.get(`/jobs/${draft.id}`), 200);
    for (let i = 0; i < 2; i++) expectStatus(await t.admin.delete(member), 204);
    expectProblem(await p.get(`/jobs/${draft.id}`), 404, "not_found");
  });

  it("M3: of both departments count when a job moves", async () => {
    const both = await addMember(t, "recruiter", ["engineering", "sales"]);
    const draft = await newDraft(t);
    expectProblem(await actors.recruiter.patch(`/jobs/${draft.id}`, { department: "sales" }), 403, "not_allowed");
    const moved = await both.patch<Job>(`/jobs/${draft.id}`, { department: "sales" });
    expectStatus(moved, 200);
    assert.equal(moved.body.version, draft.version + 1);
    expectProblem(await actors.recruiter.get(`/jobs/${draft.id}`), 404, "not_found");
    expectStatus(await actors.other_department.get(`/jobs/${draft.id}`), 200);
  });

  it("M3: also filter lists", async () => {
    const team = await newTeam();
    const [eng, sales] = [await newDraft(team), await newDraft(team, { department: "sales" })];
    const recruiter = await addMember(team, "recruiter", ["sales"]);
    const ids = async (who: Caller) => (await who.all<Job>(`/companies/${team.company.id}/jobs?limit=1`)).map((j) => j.id);
    assert.deepEqual(await ids(team.admin), [sales.id, eng.id]);
    assert.deepEqual(await ids(recruiter), [sales.id]);
    assert.deepEqual((await api.get(`/jobs?company_id=${team.company.id}`)).body.data, []);
  });

  it("M4: hide a field from people who only look", async () => {
    const job = await newJob(t);
    const applicant = await newPerson();
    const a = await apply(applicant, job.id);
    for (const [who, visible] of [[applicant, true], [actors.recruiter, true], [actors.viewer, false]] as const) {
      const one = await who.get<Application>(`/applications/${a.id}`);
      expectFields(one.body, visible ? APPLICATION_FIELDS : APPLICATION_FIELDS.replace("salary_expectation ", ""));
      if (who === applicant) continue;
      const list = await who.get(`/jobs/${job.id}/applications`);
      assert.deepEqual(list.body.data, [one.body], "the list and the single view must hide the same");
    }
  });

  it("M4: stop people from deciding about themselves", async () => {
    const job = await newJob(t);
    const recruiter = await addMember(t, "recruiter", ["engineering"]);
    const a = await apply(recruiter, job.id);
    expectStatus(await recruiter.get(`/applications/${a.id}`), 200);
    expectProblem(await decide(recruiter, a.id, "in_review"), 403, "own_application");
    assert.deepEqual((await recruiter.get(`/jobs/${job.id}/applications`)).body.data, []);
    assert.equal((await actors.recruiter.get(`/jobs/${job.id}/applications`)).body.data.length, 1);
    expectStatus(await decide(actors.recruiter, a.id, "in_review"), 200);
  });
});

describe("members", () => {
  it("M3: need departments that fit the role", async () => {
    const p = await newPerson();
    const put = (json: object) => t.admin.put(`/companies/${t.company.id}/members/${p.id}`, json);
    expectInvalid(await put({ role: "recruiter", departments: [] }), "departments");
    expectInvalid(await put({ role: "company_admin", departments: ["sales"] }), "departments");
    expectInvalid(await put({ role: "owner", departments: ["Sales Team"] }), "role", "departments[0]");
    const ok = await put({ role: "viewer", departments: ["sales"] });
    expectStatus(ok, 200);
    expectFields(ok.body, "user role departments created_at");
    expectProblem(await t.admin.put(`/companies/${t.company.id}/members/no-such-user`, { role: "viewer", departments: ["sales"] }), 404, "not_found");
  });

  it("M3: always keep one admin, also if two remove each other", async () => {
    for (let round = 0; round < 5; round++) {
      const team = await newTeam();
      const second = await addMember(team, "company_admin", []);
      const path = (p: Person) => `/companies/${team.company.id}/members/${p.id}`;
      const [a, b] = await Promise.all([team.admin.delete(path(second)), second.delete(path(team.admin))]);
      const left = [team.admin, second].filter((_, i) => [b, a][i]!.status !== 204);
      assert.equal(left.length, 1, `round ${round + 1}: ${a.status} and ${b.status}. The company has ${left.length} admins`);
      expectProblem(await left[0]!.delete(path(left[0]!)), 409, "last_admin");
      expectProblem(await left[0]!.put(path(left[0]!), { role: "viewer", departments: ["sales"] }), 409, "last_admin");
    }
  });
});

describe("the life of a job", () => {
  it("M3: goes forward only, and repeating a step is harmless", async () => {
    const draft = await newDraft(t);
    assert.deepEqual([draft.status, draft.version, draft.published_at, draft.closed_at, draft.company.id], ["draft", 1, null, null, t.company.id]);
    expectProblem(await t.admin.post(`/jobs/${draft.id}/close`), 409, "job_not_published");
    const [first, again] = [await t.admin.post<Job>(`/jobs/${draft.id}/publish`), await t.admin.post<Job>(`/jobs/${draft.id}/publish`)];
    assert.equal(first.body.status, "published");
    assert.deepEqual(again.body, first.body);
    const closed = await closeJob(t, draft.id);
    assert.deepEqual(await closeJob(t, draft.id), closed);
    expectProblem(await t.admin.post(`/jobs/${draft.id}/publish`), 409, "job_closed");
    expectProblem(await t.admin.patch(`/jobs/${draft.id}`, { title: "x" }), 409, "job_closed");
    assert.equal((await api.get(`/jobs/${draft.id}`)).body.status, "closed"); // old links still work
    expectProblem(await t.admin.patch(`/jobs/${(await newDraft(t)).id}`, {}), 422);
  });
});
