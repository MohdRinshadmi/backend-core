/** Milestone M8: one tenant can be as loud as it likes. The others must not hear it. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, expectInvalid, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, sleep, statusCounts, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  backOffice, expectFields, getTicket, HIGH_LIMITS, IMPORT_FIELDS, live, MAX_DELAY_MS, newTenant, newTicket, ok, policy, secondReplica, serviceToken, ticketInput, type Tenant, type Ticket, type TicketImport,
} from "./helpers.ts";

before(() => requireService());
/** Texts are short, so that 1,000 tickets stay under 2 MB. */
const tickets = (n: number, fields: object = {}) => Array.from({ length: n }, (_, i) => ticketInput({ subject: `Old ticket ${i}`, priority: "low", ...fields }));
const startImport = async (t: Tenant, n: number): Promise<TicketImport> => ok(await t.admin.post<TicketImport>("/ticket-imports", { tickets: tickets(n) }, { timeoutMs: 30_000 }), 202);
const readImport = async (t: Tenant, id: string): Promise<TicketImport> => ok(await t.admin.get<TicketImport>(`/ticket-imports/${id}`));
const finished = (t: Tenant, id: string, timeoutMs: number) =>
  waitFor(async () => { const i = await readImport(t, id); return i.status === "finished" ? i : false; }, { timeoutMs, intervalMs: 300, what: `the import of ${t.slug}. Is the worker running?` });

describe("requests", () => {
  it("M8: over the limit get 429, and only for this tenant", async () => {
    const [loud, quiet] = await Promise.all([newTenant({ limits: { requests_per_second: 5, burst: 20 } }), newTenant()]);
    await sleep(5000); // the bucket is full again, and the new limits are known everywhere
    const flood = burst(100, () => loud.admin.get("/me"));
    const calm = burst(20, () => quiet.admin.get("/me"));
    const counts = statusCounts(await flood);
    assert.ok((counts["200"] ?? 0) >= 20 && (counts["200"] ?? 0) <= 45, `20 at once and 5 per second, but got ${JSON.stringify(counts)}`);
    assert.equal((counts["200"] ?? 0) + (counts["429"] ?? 0), 100);
    assert.deepEqual(statusCounts(await calm), { "200": 20 });
    const res = await waitFor(async () => { const r = await loud.admin.get("/me"); return r.status === 429 ? r : false; }, { timeoutMs: 5000, intervalMs: 1, what: "another 429" });
    expectProblem(res, 429, "rate_limited");
    const wait = Number(res.headers.get("retry-after"));
    assert.ok(Number.isInteger(wait) && wait >= 1 && wait <= 10, `Retry-After: ${wait}`);
    await sleep(wait * 1000);
    expectStatus(await loud.admin.get("/me"), 200);
  });

  it("M8: count together, whichever instance, person or program sends them", async (ctx) => {
    if (!secondReplica) return ctx.skip("BASE_URL_2 is not set");
    const t = await newTenant({ limits: { requests_per_second: 2, burst: 20 } });
    const { token: apiKey } = await serviceToken(t, "intake");
    await sleep(10_000);
    const token = await t.admin.token();
    const counts = statusCounts(await burst(90, (i) => {
      const path = `/t/${t.slug}/tickets`;
      return i % 3 === 0 ? api.get(path, { token }) : i % 3 === 1 ? api.get(secondReplica + path, { token }) : api.post(path, { apiKey, json: ticketInput() });
    }));
    const through = 90 - (counts["429"] ?? 0);
    assert.ok(through >= 20 && through <= 35, JSON.stringify(counts));
  });

  it("M8: of strangers do not use up the share of a tenant", async () => {
    const t = await newTenant({ limits: { requests_per_second: 2, burst: 20 } });
    await sleep(10_000);
    await burst(200, () => api.get(`/t/${t.slug}/tickets`, { token: "not.a.token" }));
    expectStatus(await t.admin.get("/me"), 200);
  });
});

describe("imports", () => {
  it("M8: create every ticket once", async () => {
    const t = await newTenant();
    const ws = await live(t.admin, "tickets");
    const idempotencyKey = uniq("key");
    const body = { tickets: tickets(120) };
    const first = ok(await t.admin.post<TicketImport>("/ticket-imports", body, { idempotencyKey }), 202);
    expectFields(first, IMPORT_FIELDS);
    assert.equal(ok(await t.admin.post<TicketImport>("/ticket-imports", body, { idempotencyKey }), 202).id, first.id);
    const end = await finished(t, first.id, 30_000);
    assert.deepEqual([end.total, end.created], [120, 120]);
    assert.ok(end.finished_at);
    const list = await t.admin.all<Ticket>("/tickets?limit=100");
    assert.equal(list.length, 120);
    assert.equal(new Set(list.map((x) => x.subject)).size, 120);
    assert.equal(new Set(list.map((x) => x.number)).size, 120);
    assert.equal((await ws.next((m) => m.type === "import.finished")).import.id, first.id);
    assert.ok(!ws.messages.some((m) => m.type === "ticket.created"), "an import floods the screens of all agents");
    await ws.close();
  });

  it("M8: are checked before they begin, and have a limit", async () => {
    const t = await newTenant({ limits: { queued_tickets: 0 } });
    const wrong = tickets(3);
    expectInvalid(await t.admin.post("/ticket-imports", { tickets: [wrong[0], { ...wrong[1], subject: "" }, { ...wrong[2], priority: "asap" }] }), "tickets[1].subject", "tickets[2].priority");
    expectInvalid(await t.admin.post("/ticket-imports", { tickets: [] }), "tickets");
    const res = await t.admin.post("/ticket-imports", { tickets: wrong });
    expectProblem(res, 429, "quota_exceeded");
    assert.match(res.headers.get("retry-after") ?? "", /^[1-9]\d*$/);
    assert.equal((await t.admin.all("/tickets")).length, 0);
  });
});

describe("the big move", () => {
  it("M8: 10,000 waiting tickets of one tenant delay nobody else", { timeout: 300_000 }, async (ctx) => {
    const [loud, quiet] = await Promise.all([newTenant(), newTenant()]);
    ok(await quiet.admin.put("/sla-policy", policy(3, 3)));
    const imports: TicketImport[] = [];
    for (let i = 0; i < 10; i++) imports.push(await startImport(loud, 1000));

    // Timers of the quiet tenant, while the loud one keeps the workers busy.
    const small = await startImport(quiet, 10);
    const urgent = await Promise.all(Array.from({ length: 5 }, () => newTicket(quiet.admin, { priority: "urgent" })));
    const t0 = Date.now();
    await finished(quiet, small.id, 10_000);
    const took = Date.now() - t0;
    const late: number[] = [];
    for (const x of urgent) {
      const done = await waitFor(async () => { const k = await getTicket(quiet.admin, x.id); return k.sla.resolution.breached_at ? k : false; }, { timeoutMs: 3000 + MAX_DELAY_MS + 2000, intervalMs: 200, what: "the missed target of the quiet tenant" });
      late.push(Date.parse(done.sla.resolution.breached_at!) - Date.parse(x.sla.resolution.due_at!));
    }
    const waiting = (await Promise.all(imports.map((i) => readImport(loud, i.id)))).reduce((sum, i) => sum + i.total - i.created, 0);
    ctx.diagnostic(`the small import took ${took} ms, the timers were ${late.join(", ")} ms late, and ${waiting} tickets of the loud tenant were still waiting`);
    assert.ok(waiting > 0, "the 10,000 tickets were done before the quiet tenant had to wait. This run proves nothing. Take away CPU from the worker and repeat it");
    assert.ok(Math.max(...late) <= MAX_DELAY_MS, `a timer was ${Math.max(...late)} ms late`);
    expectStatus(await quiet.admin.get("/tickets"), 200);
    // No measurement ends with a pile of work for the next test.
    for (const i of imports) await finished(loud, i.id, 200_000);
  });

  it("M8: changed limits are valid without a restart", async () => {
    const t = await newTenant();
    ok(await backOffice.patch(`/tenants/${t.slug}`, { limits: { ...HIGH_LIMITS, requests_per_second: 1, burst: 5 } }));
    await sleep(5500);
    assert.ok((statusCounts(await burst(50, () => t.admin.get("/me")))["429"] ?? 0) >= 30);
    assert.ok(metricSum(await scrapeMetrics(), "http_requests_total", { status: "4xx" }) > 0);
  });
});
