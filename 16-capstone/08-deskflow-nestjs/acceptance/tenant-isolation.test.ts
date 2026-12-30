/** Milestone M2: two tenants on one system never see each other, and each role does only what it may. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { readFileSync } from "node:fs";
import { before, describe, it } from "node:test";
import { api, expectInvalid, expectProblem, expectStatus, request, requireService, uniq, waitFor, type ApiResponse } from "../../tools/acceptance-kit.ts";
import {
  addAgent, backOffice, COMMENT_FIELDS, expectFields, getTicket, inGroups, newComment, newLogin, newTenant, newTicket, ok, serviceToken, SERVICE_TOKEN_FIELDS, ticketInput, TICKET_FIELDS,
  type Agent, type Person, type Tenant, type Ticket,
} from "./helpers.ts";

let a: Tenant, b: Tenant, ticketA: Ticket;
before(async () => {
  await requireService();
  [a, b] = await Promise.all([newTenant(), newTenant()]);
  ticketA = await newTicket(a.admin, { subject: "Secret of A" });
});

describe("who are you?", () => {
  it("M2: gives 401 without a valid token, and does not say whether the tenant exists", async () => {
    const texts = new Set<string>();
    for (const slug of [a.slug, uniq("t")]) {
      for (const opts of [{}, { token: "hello" }, { token: await b.admin.token() }]) {
        const res = await api.get(`/t/${slug}/tickets`, opts);
        const p = expectProblem(res, 401, "unauthenticated");
        assert.match(res.headers.get("www-authenticate") ?? "", /^Bearer\b/i);
        texts.add(`${p.title} ${p.detail}`);
      }
    }
    assert.equal(texts.size, 1, `different answers tell strangers which companies are customers: ${[...texts].join(" | ")}`);
  });

  it("M2: accepts the token of a tenant only on the paths of this tenant", async () => {
    const token = await b.admin.token();
    for (const [method, path] of [["GET", "/me"], ["GET", "/agents"], ["GET", `/tickets/${ticketA.id}`], ["PATCH", `/tickets/${ticketA.id}`], ["POST", "/service-tokens"]] as const) {
      expectProblem(await request(method, `/t/${a.slug}${path}`, { token, ...(method === "GET" ? {} : { json: {} }) }), 401, "unauthenticated");
    }
  });
});

describe("what may you do?", () => {
  it("M2: follows the table of rights for every role", async () => {
    const people: Record<string, Person> = { admin: a.admin, agent: await addAgent(a, "agent"), viewer: await addAgent(a, "viewer") };
    const target = await addAgent(a, "viewer");
    const requests: [string, string, unknown, Record<string, number>][] = [
      ["GET", "/me", undefined, { admin: 200, agent: 200, viewer: 200 }],
      ["GET", "/agents", undefined, { admin: 200, agent: 200, viewer: 200 }],
      ["GET", "/tickets", undefined, { admin: 200, agent: 200, viewer: 200 }],
      ["GET", `/tickets/${ticketA.id}`, undefined, { admin: 200, agent: 200, viewer: 200 }],
      ["GET", `/tickets/${ticketA.id}/comments`, undefined, { admin: 200, agent: 200, viewer: 200 }],
      ["POST", "/tickets", ticketInput(), { admin: 201, agent: 201, viewer: 403 }],
      ["PATCH", `/tickets/${ticketA.id}`, { priority: "high" }, { admin: 200, agent: 200, viewer: 403 }],
      ["POST", `/tickets/${ticketA.id}/comments`, { body_html: "Hello" }, { admin: 201, agent: 201, viewer: 403 }],
      ["PATCH", `/agents/${target.id}`, { role: "viewer" }, { admin: 200, agent: 403, viewer: 403 }],
      ["GET", "/service-tokens", undefined, { admin: 200, agent: 403, viewer: 403 }],
      ["POST", "/service-tokens", { name: "x", purpose: "intake" }, { admin: 201, agent: 403, viewer: 403 }],
    ];
    const wrong: string[] = [];
    for (const [method, path, json, expected] of requests) {
      for (const [role, status] of Object.entries(expected)) {
        const res = await people[role]!.send(method, path, json === undefined ? {} : { json });
        if (res.status !== status) wrong.push(`${role} ${method} ${path}: ${res.status} instead of ${status}`);
        else if (status === 403) expectProblem(res, 403, "not_allowed");
      }
    }
    assert.deepEqual(wrong, []);
  });

  it("M2: a new role is valid with the next request, although the token is the same", async () => {
    const p = await addAgent(a, "agent");
    expectStatus(await p.post("/tickets", ticketInput()), 201);
    ok(await a.admin.patch(`/agents/${p.id}`, { role: "viewer" }));
    expectProblem(await p.post("/tickets", ticketInput()), 403, "not_allowed");
  });

  it("M2: a tenant always keeps an admin, also if two leave at the same moment", async () => {
    for (let round = 0; round < 5; round++) {
      const t = await newTenant();
      const second = await addAgent(t, "admin");
      const results = await Promise.all([t.admin.patch(`/agents/${second.id}`, { role: "viewer" }), second.patch(`/agents/${t.admin.id}`, { role: "viewer" })]);
      const admins = (await t.admin.all<Agent>("/agents")).filter((x) => x.role === "admin");
      assert.equal(admins.length, 1, `round ${round}: ${results.map((r) => r.status).join(", ")}`);
      const last = admins[0]!.id === second.id ? second : t.admin;
      expectProblem(await last.patch(`/agents/${last.id}`, { role: "agent" }), 409, "last_admin");
    }
  });
});

describe("two tenants", () => {
  it("M2: cannot read or change anything with a guessed ID", async () => {
    const tokenOfA = await serviceToken(a, "intake");
    const wrong: string[] = [];
    const tries: [string, string, unknown?][] = [
      ["GET", `/tickets/${ticketA.id}`], ["PATCH", `/tickets/${ticketA.id}`, { subject: "Changed by B" }], ["GET", `/tickets/${ticketA.id}/comments`],
      ["POST", `/tickets/${ticketA.id}/comments`, { body_html: "From B" }], ["GET", `/tickets/${ticketA.id}/print`], ["PATCH", `/agents/${a.admin.id}`, { role: "viewer" }], ["DELETE", `/service-tokens/${tokenOfA.id}`],
    ];
    for (const [method, path, json] of tries) {
      const mine = await b.admin.send(method, path, json === undefined ? {} : { json });
      const invented = await b.admin.send(method, path.replace(/(tickets|agents|service-tokens)\/[^/]+/, `$1/${uniq("none")}`), json === undefined ? {} : { json });
      if (mine.status !== 404 || invented.status !== 404) wrong.push(`${method} ${path}: ${mine.status}, and ${invented.status} for an ID that does not exist`);
    }
    assert.deepEqual(wrong, []);
    assert.notEqual((await getTicket(a.admin, ticketA.id)).subject, "Changed by B");
    assert.ok(!(await a.admin.all<{ body_html: string }>(`/tickets/${ticketA.id}/comments`)).some((c) => c.body_html.includes("From B")));
  });

  it("M2: cannot connect a ticket with a person of the other tenant", async () => {
    const mine = await newTicket(b.admin);
    const texts = new Set<string>();
    for (const assignee_id of [a.admin.id, uniq("nobody")]) {
      const p = expectInvalid(await b.admin.patch(`/tickets/${mine.id}`, { assignee_id }), "assignee_id");
      texts.add(p.errors!.map((e) => `${e.code} ${e.message}`).join());
      expectInvalid(await b.admin.post("/tickets", ticketInput({ assignee_id })), "assignee_id");
    }
    assert.equal(texts.size, 1, "the answer tells whether a person exists in another tenant");
    assert.equal((await getTicket(b.admin, mine.id)).assignee, null);
    assert.equal(ok(await b.admin.patch<Ticket>(`/tickets/${mine.id}`, { assignee_id: b.admin.id })).assignee?.id, b.admin.id);
  });

  it("M2: have their own lists, numbers and idempotency keys", async () => {
    const [x, y] = await Promise.all([newTenant(), newTenant()]);
    const idempotencyKey = uniq("key");
    const [tx, ty] = [ok(await x.admin.post<Ticket>("/tickets", ticketInput(), { idempotencyKey }), 201), ok(await y.admin.post<Ticket>("/tickets", ticketInput(), { idempotencyKey }), 201)];
    assert.notEqual(tx.id, ty.id, "the same key of another tenant returned a foreign ticket");
    assert.deepEqual([tx.number, ty.number], [1, 1]);
    expectFields(tx, TICKET_FIELDS, "sla");
    for (const [t, own] of [[x, tx], [y, ty]] as const) {
      assert.deepEqual((await t.admin.all<Ticket>("/tickets")).map((k) => k.id), [own.id]);
      assert.deepEqual((await t.admin.all<Agent>("/agents")).map((k) => k.id), [t.admin.id]);
    }
    // Numbers are given out one by one, also when many arrive together.
    const many = await Promise.all(Array.from({ length: 20 }, () => newTicket(x.admin)));
    assert.equal(new Set(many.map((k) => k.number)).size, 20);
  });

  it("M2: never mix on shared database connections", async () => {
    // The classic leak: a setting of the session stays on the connection, and the next request finds it there.
    const tenants = await Promise.all([newTenant(), newTenant(), newTenant()]);
    const own = await Promise.all(tenants.map((t) => newTicket(t.admin)));
    await inGroups(Array.from({ length: 600 }), 60, async (_, i) => {
      const k = i % 3;
      const t = tenants[k]!;
      const res: ApiResponse = i % 5 === 0 ? await t.admin.post("/tickets", { subject: 1 }) : await t.admin.get("/tickets"); // errors, too: they must clean up
      if (i % 5 === 0) return expectStatus(res, 422);
      assert.deepEqual(ok(res).data.map((x: Ticket) => x.id), [own[k]!.id]);
    });
  });

  it("M2: a suspended tenant is closed, and the other one goes on", async () => {
    const t = await newTenant();
    ok(await backOffice.patch(`/tenants/${t.slug}`, { status: "suspended" }));
    await waitFor(async () => (await t.admin.get("/tickets")).status === 403, { timeoutMs: 6000, intervalMs: 250, what: "the suspension within 5 s" });
    expectProblem(await t.admin.get("/me"), 403, "tenant_suspended");
    expectStatus(await b.admin.get("/me"), 200);
    ok(await backOffice.patch(`/tenants/${t.slug}`, { status: "active" }));
    await waitFor(async () => (await t.admin.get("/tickets")).status === 200, { timeoutMs: 6000, intervalMs: 250, what: "the end of the suspension within 5 s" });
  });
});

describe("programs", () => {
  it("M2: an intake token creates tickets and comments of the requester, and nothing else", async () => {
    const { id, token: apiKey, ...rest } = await serviceToken(a, "intake");
    expectFields({ id, ...rest }, SERVICE_TOKEN_FIELDS);
    const path = `/t/${a.slug}/tickets`;
    const ticket = ok(await api.post<Ticket>(path, { apiKey, json: ticketInput() }), 201);
    const comment = ok(await api.post(`${path}/${ticket.id}/comments`, { apiKey, json: { body_html: "Any news?" } }), 201);
    expectFields(comment, COMMENT_FIELDS);
    assert.deepEqual([comment.author, comment.visibility], [null, "public"]);
    expectInvalid(await api.post(`${path}/${ticket.id}/comments`, { apiKey, json: { body_html: "Hidden", visibility: "internal" } }), "visibility");
    for (const p of [path, `${path}/${ticket.id}`, `/t/${a.slug}/agents`]) expectProblem(await api.get(p, { apiKey }), 403, "insufficient_scope");
    expectProblem(await api.post(`/t/${b.slug}/tickets`, { apiKey, json: ticketInput() }), 401, "unauthenticated");
    expectProblem(await api.get("/tenants/" + a.slug, { apiKey }), 401, "unauthenticated");

    const list = ok(await a.admin.get<{ data: { id: string; token?: string }[] }>("/service-tokens"));
    assert.ok(list.data.some((x) => x.id === id));
    assert.ok(!JSON.stringify(list).includes(apiKey), "the list shows the secret again");
    expectStatus(await a.admin.delete(`/service-tokens/${id}`), 204);
    expectProblem(await api.post(path, { apiKey, json: ticketInput() }), 401, "unauthenticated");
  });

  it("M2: a requester who writes again opens the ticket, and an agent does not", async () => {
    const { token: apiKey } = await serviceToken(a, "intake");
    for (const status of ["pending", "solved"]) {
      const ticket = await newTicket(a.admin);
      ok(await a.admin.patch(`/tickets/${ticket.id}`, { status }));
      await newComment(a.admin, ticket.id);
      assert.equal((await getTicket(a.admin, ticket.id)).status, status);
      expectStatus(await api.post(`/t/${a.slug}/tickets/${ticket.id}/comments`, { apiKey, json: { body_html: "It is still broken" } }), 201);
      assert.equal((await getTicket(a.admin, ticket.id)).status, "open");
    }
  });
});

describe("the database itself", () => {
  it("M2: protects every table with a tenant, against the role of the service", async (t) => {
    const cmd = process.env.PSQL_CMD?.trim();
    if (!cmd) return t.skip("PSQL_CMD is not set");
    const sql = readFileSync(new URL("./rls-audit.sql", import.meta.url), "utf8");
    // The last line proves that the query really ran. Without it, an empty answer means nothing.
    const out = await new Promise<string>((resolve, reject) => {
      const child = exec(cmd, { timeout: 20_000 }, (e, stdout, stderr) => (e ? reject(new Error(`PSQL_CMD failed: ${stderr || e.message}`)) : resolve(stdout)));
      child.stdin!.on("error", () => { /* the callback above reports it */ });
      child.stdin!.end(`${sql}\nSELECT 'tables with a tenant: ' || count(*) FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'tenant_id' WHERE c.relkind IN ('r', 'p');\n`);
    });
    const lines = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const count = Number(/^tables with a tenant: (\d+)$/.exec(lines.at(-1) ?? "")?.[1]);
    assert.ok(count >= 3, `expected at least agents, tickets and comments, but got: ${out.slice(0, 300)}`);
    assert.deepEqual(lines.slice(0, -1), []);
  });

  it("M2: a person without an account in this tenant is nobody here", async () => {
    // Both tenants use the same realm. Whoever belongs to A is a stranger in B.
    const p = await newLogin(a);
    expectStatus(await p.get("/me"), 200);
    assert.ok(!(await b.admin.all<Agent>("/agents")).some((x) => x.email === p.email));
  });
});
