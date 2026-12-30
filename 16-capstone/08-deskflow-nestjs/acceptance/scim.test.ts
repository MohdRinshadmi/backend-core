/** Milestone M4: the directory of the company creates accounts, and above all, switches them off. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, expectProblem, expectStatus, request, requireService, uniq, uniqEmail, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { getTicket, newComment, newLogin, newTenant, newTicket, ok, serviceToken, ticketInput, type Agent, type Comment, type Person, type Tenant } from "./helpers.ts";

const USER = "urn:ietf:params:scim:schemas:core:2.0:User";
const PATCH = "urn:ietf:params:scim:api:messages:2.0:PatchOp";
const LIST = "urn:ietf:params:scim:api:messages:2.0:ListResponse";
const ERROR = "urn:ietf:params:scim:api:messages:2.0:Error";

class Directory {
  constructor(readonly t: Tenant, readonly token: string) {}
  send = (method: string, path: string, json?: unknown): Promise<ApiResponse> =>
    request(method, `/t/${this.t.slug}/scim/v2${path}`, { token: this.token, ...(json === undefined ? {} : { body: JSON.stringify(json), headers: { "content-type": "application/scim+json" } }) });
  create = async (fields: object = {}) => ok(await this.send("POST", "/Users", userInput(fields)), 201);
  patch = (id: string, ...Operations: object[]) => this.send("PATCH", `/Users/${id}`, { schemas: [PATCH], Operations });
}
const userInput = (fields: object = {}) => {
  const email = uniqEmail("scim");
  return { schemas: [USER], externalId: uniq("subject"), userName: email, displayName: "Sam Scim", emails: [{ value: email, primary: true }], active: true, roles: [{ value: "agent", primary: true }], ...fields };
};
async function newDirectory(): Promise<Directory> {
  const t = await newTenant({ justInTime: false });
  return new Directory(t, (await serviceToken(t, "scim")).token);
}
/** Somebody who can sign in, and whom the directory has created. */
async function employee(d: Directory, role = "agent"): Promise<{ p: Person; id: string }> {
  const p = await newLogin(d.t);
  const { id } = await d.create({ externalId: p.subject, userName: p.email, emails: [{ value: p.email, primary: true }], roles: [{ value: role }] });
  p.id = id;
  return { p, id };
}
function expectScimError(res: ApiResponse, status: number, scimType?: string): void {
  expectStatus(res, status);
  assert.match(res.headers.get("content-type") ?? "", /^application\/scim\+json\b/);
  assert.deepEqual(res.body.schemas, [ERROR]);
  assert.equal(res.body.status, String(status), "in SCIM, the status is a string");
  if (scimType) assert.equal(res.body.scimType, scimType);
}

before(() => requireService());

describe("creating accounts", () => {
  it("M4: a new employee can work at once, with the role from the directory", async () => {
    const d = await newDirectory();
    const p = await newLogin(d.t);
    expectProblem(await p.get("/me"), 403, "not_provisioned");
    const res = await d.send("POST", "/Users", userInput({ externalId: p.subject, userName: p.email, emails: [{ value: p.email }] }));
    expectStatus(res, 201);
    assert.match(res.headers.get("content-type") ?? "", /^application\/scim\+json\b/);
    assert.ok(res.body.schemas.includes(USER));
    assert.deepEqual([res.body.externalId, res.body.userName, res.body.active, res.body.roles[0].value, res.body.meta.resourceType], [p.subject, p.email, true, "agent", "User"]);
    assert.ok(res.body.meta.location.endsWith(`/t/${d.t.slug}/scim/v2/Users/${res.body.id}`));
    const me = await p.me();
    assert.deepEqual([me.id, me.role, me.display_name], [res.body.id, "agent", "Sam Scim"]);
    assert.deepEqual(ok(await d.send("GET", `/Users/${me.id}`)), res.body);
  });

  it("M4: fills in what is missing, and ignores what it does not know", async () => {
    const d = await newDirectory();
    const email = uniqEmail("bare");
    const user = ok(await d.send("POST", "/Users", { schemas: [USER, "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User"], externalId: uniq("s"), userName: email, name: { givenName: "A", formatted: "Alex Example" }, title: "Boss", "urn:ietf:params:scim:schemas:extension:enterprise:2.0:User": { department: "Sales" } }), 201);
    assert.deepEqual([user.displayName, user.active, user.roles[0].value], ["Alex Example", true, "viewer"]);
    assert.equal((await d.t.admin.all<Agent>("/agents")).find((a) => a.id === user.id)?.email, email);
  });

  it("M4: refuses duplicates in the language of SCIM", async () => {
    const d = await newDirectory();
    const first = await d.create();
    expectScimError(await d.send("POST", "/Users", userInput({ userName: first.userName.toUpperCase() })), 409, "uniqueness");
    expectScimError(await d.send("POST", "/Users", userInput({ externalId: first.externalId })), 409, "uniqueness");
    expectScimError(await d.send("POST", "/Users", { schemas: [USER], userName: "x" }), 400, "invalidValue");
    expectScimError(await d.send("POST", "/Users", userInput({ roles: [{ value: "emperor" }] })), 400, "invalidValue");
    // The same person in another tenant is no duplicate.
    await (await newDirectory()).create({ userName: first.userName, externalId: first.externalId });
  });
});

describe("finding accounts", () => {
  it("M4: filters by name and external ID, because every directory asks this first", async () => {
    const d = await newDirectory();
    const user = await d.create();
    const find = async (filter: string) => ok(await d.send("GET", `/Users?filter=${encodeURIComponent(filter)}`));
    for (const f of [`userName eq "${user.userName}"`, `username EQ "${user.userName.toUpperCase()}"`, `externalId eq "${user.externalId}"`]) {
      const page = await find(f);
      assert.deepEqual([page.schemas, page.totalResults, page.Resources.map((u: any) => u.id)], [[LIST], 1, [user.id]], f);
    }
    const none = await find('userName eq "nobody@example.test"');
    assert.deepEqual([none.totalResults, none.Resources], [0, []], "no result is an empty list, not 404");
    for (const f of ['userName co "a"', "userName eq", 'title eq "Boss"', `userName eq "x' OR '1'='1`]) expectScimError(await d.send("GET", `/Users?filter=${encodeURIComponent(f)}`), 400, "invalidFilter");
  });

  it("M4: counts pages from 1", async () => {
    const d = await newDirectory();
    for (let i = 0; i < 4; i++) await d.create();
    const page = async (q: string) => ok(await d.send("GET", `/Users?${q}`));
    const [one, two, three] = [await page("startIndex=1&count=2"), await page("startIndex=3&count=2"), await page("startIndex=5&count=2")];
    assert.deepEqual([one.totalResults, one.startIndex, one.itemsPerPage], [5, 1, 2]); // with the first admin
    assert.deepEqual([one, two, three].map((p) => p.Resources.length), [2, 2, 1]);
    assert.equal(new Set([one, two, three].flatMap((p) => p.Resources.map((u: any) => u.id))).size, 5);
    const zero = await page("count=0");
    assert.deepEqual([zero.totalResults, zero.Resources ?? []], [5, []]);
  });
});

describe("switching accounts off", () => {
  const dialects: [string, object][] = [
    ["with a path", { op: "replace", path: "active", value: false }],
    ["without a path", { op: "replace", value: { active: false } }],
    ["with capital letters and text", { op: "Replace", path: "active", value: "False" }],
  ];
  for (const [name, operation] of dialects) {
    it(`M4: counts with the next request, ${name}`, async () => {
      const d = await newDirectory();
      const { p, id } = await employee(d);
      expectStatus(await p.get("/me"), 200);
      assert.equal(ok(await d.patch(id, operation)).active, false);
      expectProblem(await p.get("/tickets"), 403, "deactivated"); // the token itself is still valid for minutes
      ok(await d.patch(id, { op: "replace", path: "active", value: true }));
      assert.equal((await p.me()).id, id);
    });
  }

  it("M4: gives their open tickets back to the team, and keeps what they wrote", async () => {
    const d = await newDirectory();
    const { p, id } = await employee(d);
    const [open, solved] = [await newTicket(p, { assignee_id: id }), await newTicket(p, { assignee_id: id })];
    ok(await p.patch(`/tickets/${solved.id}`, { status: "solved" }));
    await newComment(p, open.id);
    expectStatus(await d.send("DELETE", `/Users/${id}`), 204);
    expectProblem(await p.get("/me"), 403, "deactivated");
    expectScimError(await d.send("GET", `/Users/${id}`), 404);
    assert.equal((await getTicket(d.t.admin, open.id)).assignee, null);
    assert.equal((await getTicket(d.t.admin, solved.id)).assignee?.id, id);
    assert.equal((await d.t.admin.all<Comment>(`/tickets/${open.id}/comments`)).at(-1)!.author?.id, id);
    assert.equal((await d.t.admin.post("/tickets", ticketInput({ assignee_id: id }))).status, 422, "a former employee got a new ticket");
    // They come back a year later.
    const again = await d.create({ externalId: p.subject, userName: p.email });
    assert.deepEqual([again.id, again.active], [id, true]);
    assert.equal((await p.me()).id, id);
  });

  it("M4: works for the last admin, too, because the directory decides", async () => {
    const d = await newDirectory();
    ok(await d.patch(d.t.admin.id, { op: "replace", path: "active", value: false }));
    expectProblem(await d.t.admin.get("/me"), 403, "deactivated");
  });
});

describe("changing accounts", () => {
  it("M4: PUT replaces, and PATCH changes all or nothing", async () => {
    const d = await newDirectory();
    const user = await d.create();
    const email = uniqEmail("new-name");
    const put = ok(await d.send("PUT", `/Users/${user.id}`, userInput({ externalId: user.externalId, userName: email, emails: [{ value: email, primary: true }], displayName: "New Name", roles: [{ value: "admin" }] })));
    assert.deepEqual([put.id, put.displayName, put.userName, put.roles[0].value], [user.id, "New Name", email, "admin"]);
    const other = await d.create();
    expectScimError(await d.patch(user.id, { op: "replace", path: "displayName", value: "Half" }, { op: "replace", path: "userName", value: other.userName }), 409, "uniqueness");
    assert.equal(ok(await d.send("GET", `/Users/${user.id}`)).displayName, "New Name", "half of a refused request was saved");
    ok(await d.patch(user.id, { op: "add", path: "title", value: "Boss" }, { op: "replace", path: "roles", value: [{ value: "viewer" }] }));
    assert.equal(ok(await d.send("GET", `/Users/${user.id}`)).roles[0].value, "viewer");
    expectScimError(await d.patch(user.id, { op: "explode", path: "active" }), 400, "invalidSyntax");
    expectScimError(await d.patch(uniq("nobody"), { op: "replace", path: "active", value: false }), 404);
  });
});

describe("the door of the directory", () => {
  it("M4: opens only SCIM, and only for its own tenant", async () => {
    const [a, b] = await Promise.all([newDirectory(), newDirectory()]);
    const user = await a.create();
    expectScimError(await b.send("GET", `/Users/${user.id}`), 404);
    expectScimError(await b.patch(user.id, { op: "replace", path: "active", value: false }), 404);
    assert.equal(ok(await b.send("GET", `/Users?filter=${encodeURIComponent(`userName eq "${user.userName}"`)}`)).totalResults, 0);
    expectScimError(await new Directory(a.t, b.token).send("GET", "/Users"), 401);
    expectScimError(await new Directory(a.t, await a.t.admin.token()).send("GET", "/Users"), 403); // not even an admin
    expectProblem(await api.get(`/t/${a.t.slug}/tickets`, { token: a.token }), 403, "insufficient_scope");
    const config = ok(await a.send("GET", "/ServiceProviderConfig"));
    assert.deepEqual([config.patch.supported, config.filter.supported, config.bulk.supported], [true, true, false]);
  });
});
