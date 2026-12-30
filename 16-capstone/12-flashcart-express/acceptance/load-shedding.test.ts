/** Milestone M7: more people than the shop can serve. Some wait, some hear no, and nobody waits for nothing. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { api, env, expectProblem, expectStatus, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { admitted, answer, Customer, customers, expectFields, FakePay, inGroups, newSale, ok, percentile, sendOrder, sleep, steadyLoad, stock, takeTicket, tally, TICKET_FIELDS, type Ticket } from "./helpers.ts";

const ADMISSION_MS = Number(env("ADMISSION_SECONDS", "10")) * 1000;
let pay: FakePay;
before(async () => { await requireService(); pay = await FakePay.start(); });
after(() => pay?.close());

/** The most people who were admitted in any second. The time of an admission is admitted_until minus ADMISSION_SECONDS. */
function busiestSecond(tickets: Ticket[]): number {
  const times = tickets.map((t) => Date.parse(t.admitted_until!) - ADMISSION_MS).sort((a, b) => a - b);
  return Math.max(...times.map((from) => times.filter((x) => x >= from && x < from + 1000).length));
}
const wait = (c: Customer, id: string) => waitFor(async () => { const t = ok(await c.get<Ticket>(`/tickets/${id}`)); return t.status !== "waiting" && t; }, { timeoutMs: 30_000, intervalMs: 300, what: "the ticket to be admitted" });

describe("the waiting room", () => {
  it("lets people in at a steady rate, in the order of their tickets", async () => {
    const sale = await newSale({ admissions_per_second: 10, quantity: 100 });
    const line: { c: Customer; ticket: Ticket }[] = [];
    for (const c of customers(50)) line.push({ c, ticket: ok(await takeTicket(c, sale.id), 201) });
    expectFields(line[0]!.ticket, TICKET_FIELDS);
    assert.equal(line[0]!.ticket.status, "admitted", "nobody is in front of the first one");
    const last = line.at(-1)!.ticket;
    assert.equal(last.status, "waiting");
    assert.equal(last.admitted_until, null);
    assert.ok(last.position >= 5 && last.position <= 49 && last.estimated_wait_seconds >= 1 && last.estimated_wait_seconds <= 6, JSON.stringify(last));
    const done = await Promise.all(line.map(({ c, ticket }) => wait(c, ticket.id)));
    assert.ok(busiestSecond(done) <= 12, `${busiestSecond(done)} people were admitted in one second, and 10 are allowed`);
    const times = done.map((t) => Date.parse(t.admitted_until!));
    assert.deepEqual(times, [...times].sort((a, b) => a - b), "somebody has overtaken somebody else");
  });

  it("does not save up a quiet time", async () => {
    const sale = await newSale({ admissions_per_second: 5 });
    await admitted(new Customer(), sale.id);
    await sleep(4_000);
    const crowd = customers(15);
    const tickets = await Promise.all(crowd.map(async (c) => ok(await takeTicket(c, sale.id), 201)));
    const done = await Promise.all(tickets.map((t, i) => wait(crowd[i]!, t.id)));
    assert.ok(busiestSecond(done) <= 7, `${busiestSecond(done)} people in one second after a quiet time, and 5 are allowed`);
  });

  it("gives one ticket to one customer", async () => {
    const [sale, sam] = [await newSale({ admissions_per_second: 1 }), new Customer()];
    await takeTicket(new Customer(), sale.id);
    const answers = await Promise.all(Array.from({ length: 8 }, () => takeTicket(sam, sale.id)));
    assert.deepEqual(tally(answers.map((a) => ({ status: answer(a) }))), { "200": 7, "201": 1 });
    assert.equal(new Set(answers.map((a) => a.body.id)).size, 1);
    expectProblem(await new Customer().get(`/tickets/${answers[0]!.body.id}`), 404, "not_found");
  });

  it("cannot be passed by", async () => {
    const [sale, other] = [await newSale({ admissions_per_second: 1 }), await newSale()];
    const [first, second, thief] = [new Customer(), new Customer(), new Customer()];
    const good = await admitted(first, sale.id);
    await takeTicket(new Customer(), sale.id);
    const waiting = ok(await takeTicket(second, sale.id), 201);
    assert.equal(waiting.status, "waiting");
    expectProblem(await sendOrder(second, sale.id, waiting.id), 403, "not_admitted");
    expectProblem(await sendOrder(thief, sale.id, good), 403, "not_admitted");
    expectProblem(await sendOrder(thief, sale.id, "made-up"), 403, "not_admitted");
    expectProblem(await sendOrder(second, sale.id, await admitted(second, other.id)), 403, "not_admitted");
    expectStatus(await sendOrder(first, sale.id, good), 202);
  });

  it("closes the door behind those who do not buy", async () => {
    const [sale, sam] = [await newSale(), new Customer()];
    const ticket = await admitted(sam, sale.id);
    await sleep(ADMISSION_MS + 1_000);
    assert.equal(ok(await sam.get<Ticket>(`/tickets/${ticket}`)).status, "expired");
    expectProblem(await sendOrder(sam, sale.id, ticket), 403, "not_admitted");
    assert.notEqual(ok(await takeTicket(sam, sale.id), 201).id, ticket);
  });

  it("has a size", async () => {
    const sale = await newSale({ admissions_per_second: 1, waiting_room_size: 5 });
    const answers = await Promise.all(customers(30).map((c) => takeTicket(c, sale.id)));
    const inside = answers.filter((a) => a.status === 201).length;
    assert.ok(inside >= 5 && inside <= 9, `${inside} people got a ticket. One is admitted at once, 5 may wait, and a few more while the test runs`);
    for (const a of answers) if (a.status !== 201) { expectProblem(a, 503, "waiting_room_full"); assert.ok(Number(a.headers.get("retry-after")) >= 1); }
  });
});

describe("too many orders", () => {
  it("are refused early, and the rest of the shop does not notice", async (t) => {
    const sale = await newSale({ quantity: 100_000, limit_per_customer: 10 });
    const crowd = await inGroups(customers(100), 50, async (c) => ({ c, ticket: await admitted(c, sale.id) }));
    const browsing = steadyLoad(30, () => api.get("/products"));
    const answers = (await Promise.all(crowd.flatMap(({ c, ticket }) => Array.from({ length: 10 }, () => sendOrder(c, sale.id, ticket)))));
    const pages = await browsing.stop();
    const seen = tally(answers.map((a) => ({ status: answer(a) })));
    t.diagnostic(`${JSON.stringify(seen)}, products p95 ${Math.round(percentile(pages.map((p) => p.ms), 95))} ms`);
    assert.deepEqual(Object.keys(seen).sort(), ["202", "503 overloaded"], "1,000 orders at once must be more than MAX_ORDERS_IN_FLIGHT");
    const refused = answers.find((a) => a.status === 503)!;
    expectProblem(refused, 503, "overloaded");
    assert.ok(Number(refused.headers.get("retry-after")) >= 1);
    assert.deepEqual(tally(pages), { "200": pages.length });
    assert.ok(percentile(pages.map((p) => p.ms), 95) < 500, "the catalogue needs its own room");
    const s = await stock(sale.id);
    assert.equal(s.reserved + s.sold, seen["202"], "refused means that nothing has happened");
  });
});
