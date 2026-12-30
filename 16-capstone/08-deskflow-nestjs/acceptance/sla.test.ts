/** Milestone M7: every ticket has two clocks. They count only the office hours, and somebody notices when they run out. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { before, describe, it } from "node:test";
import { api, expectInvalid, requireService, sleep, waitFor } from "../../tools/acceptance-kit.ts";
import { CLOCK_FIELDS, DAYS, expectFields, getTicket, live, MAX_DELAY_MS, newComment, newTenant, newTicket, ok, policy, serviceToken, type Tenant, type Ticket } from "./helpers.ts";

const run = promisify(exec);
before(() => requireService());

const ms = (iso: string | null) => Date.parse(iso ?? "");
const near = (got: string | null, expectedMs: number, what: string, toleranceMs = 1500) => assert.ok(Math.abs(ms(got) - expectedMs) <= toleranceMs, `${what}: ${got} instead of ${new Date(expectedMs).toISOString()}`);
async function withPolicy(...args: Parameters<typeof policy>): Promise<Tenant> {
  const t = await newTenant();
  ok(await t.admin.put("/sla-policy", policy(...args)));
  return t;
}
const urgent = (t: Tenant) => newTicket(t.admin, { priority: "urgent" });
const setStatus = async (t: Tenant, id: string, status: string): Promise<Ticket> => ok(await t.admin.patch<Ticket>(`/tickets/${id}`, { status }));
const breached = (t: Tenant, id: string, clock: "first_response" | "resolution", timeoutMs: number) =>
  waitFor(async () => { const x = await getTicket(t.admin, id); return x.sla[clock].state === "breached" ? x : false; }, { timeoutMs, intervalMs: 200, what: `the missed ${clock}. Is the worker running?` });

describe("the policy", () => {
  it("M7: has a useful start, and can be replaced", async () => {
    const t = await newTenant({ time_zone: "Asia/Kolkata" });
    const start = ok(await t.admin.get("/sla-policy"));
    assert.equal(start.time_zone, "Asia/Kolkata");
    assert.deepEqual(start.business_hours, DAYS.slice(0, 5).map((day) => ({ day, from: "09:00", to: "17:00" })));
    assert.deepEqual(start.targets.urgent, { first_response_seconds: 3600, resolution_seconds: 28_800 });
    const next = policy(60, 120, { time_zone: "America/New_York", business_hours: [{ day: "monday", from: "08:00", to: "12:00" }, { day: "monday", from: "13:00", to: "24:00" }], holidays: ["2027-12-24"] });
    assert.deepEqual(ok(await t.admin.put("/sla-policy", next)), next);
    assert.deepEqual(ok(await t.admin.get("/sla-policy")), next);
  });

  it("M7: refuses what makes no sense", async () => {
    const t = await newTenant();
    const put = (fields: object) => t.admin.put("/sla-policy", policy(60, 120, fields));
    expectInvalid(await put({ time_zone: "CET+1" }), "time_zone");
    expectInvalid(await put({ business_hours: [] }), "business_hours"); // the clock would never run
    expectInvalid(await put({ business_hours: [{ day: "monday", from: "17:00", to: "09:00" }] }), "business_hours[0].to");
    expectInvalid(await put({ business_hours: [{ day: "monday", from: "09:00", to: "13:00" }, { day: "monday", from: "12:00", to: "17:00" }] }), "business_hours[1]");
    expectInvalid(await put({ holidays: ["2027-12-24", "2027-02-30"] }), "holidays[1]");
  });
});

describe("due dates", () => {
  it("M7: are simple if somebody is always there", async () => {
    const ticket = await urgent(await withPolicy(600, 3600));
    for (const c of Object.values(ticket.sla)) { expectFields(c, CLOCK_FIELDS); assert.equal(c.state, "running"); }
    near(ticket.sla.first_response.due_at, ms(ticket.created_at) + 600_000, "first response");
    near(ticket.sla.resolution.due_at, ms(ticket.created_at) + 3_600_000, "resolution");
  });

  // The offices open on one single day, a few days ahead, so that the result does not depend on the time of the test.
  for (const zone of ["Europe/Berlin", "America/New_York", "Asia/Kathmandu"]) {
    it(`M7: count office hours in ${zone}, and skip holidays`, async () => {
      const local = (at: number) => new Date(at).toLocaleDateString("sv-SE", { timeZone: zone }); // 2027-03-28
      const date = local(Date.now() + 3 * 86_400_000);
      const day = DAYS[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7]!;
      const instant = (d: string, clock: string) => {
        // The offset of the zone, taken at the wanted moment. Good enough here, because no zone changes it at 9 or 14 o'clock.
        const guess = Date.parse(`${d}T${clock}:00Z`);
        const shown = Date.parse(`${new Date(guess).toLocaleString("sv-SE", { timeZone: zone }).replace(" ", "T")}Z`);
        return guess - (shown - guess);
      };
      const hours = [{ day, from: "09:00", to: "12:00" }, { day, from: "13:00", to: "17:00" }];
      const open = await withPolicy(3600, 4 * 3600, { time_zone: zone, business_hours: hours });
      const a = await urgent(open);
      near(a.sla.first_response.due_at, instant(date, "10:00"), "one hour after the offices open");
      near(a.sla.resolution.due_at, instant(date, "14:00"), "four hours, with a break at noon");
      const nextWeek = new Date(Date.parse(`${date}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
      const closed = await withPolicy(3600, 8 * 3600, { time_zone: zone, business_hours: hours, holidays: [date] });
      const b = await urgent(closed);
      near(b.sla.first_response.due_at, instant(nextWeek, "10:00"), "one week later, because of the holiday");
      near(b.sla.resolution.due_at, instant(new Date(Date.parse(`${nextWeek}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10), "10:00"), "eight hours need two of these days");
    });
  }
});

describe("the clocks", () => {
  it("M7: the first answer of an agent stops the first one. A note and the requester do not", async () => {
    const t = await withPolicy(600, 3600);
    const ticket = await urgent(t);
    await newComment(t.admin, ticket.id, "for us", "internal");
    const { token: apiKey } = await serviceToken(t, "intake");
    ok(await api.post(`/t/${t.slug}/tickets/${ticket.id}/comments`, { apiKey, json: { body_html: "Hello?" } }), 201);
    assert.equal((await getTicket(t.admin, ticket.id)).sla.first_response.state, "running");
    const c = await newComment(t.admin, ticket.id);
    const { first_response, resolution } = (await getTicket(t.admin, ticket.id)).sla;
    assert.deepEqual([first_response.state, resolution.state], ["met", "running"]);
    near(first_response.completed_at, ms(c.created_at), "the time of the answer");
  });

  it("M7: the second one pauses while the requester has to answer", async () => {
    const t = await withPolicy(600, 3600);
    const ticket = await urgent(t);
    const paused = (await setStatus(t, ticket.id, "pending")).sla;
    assert.deepEqual([paused.resolution.state, paused.resolution.due_at, paused.first_response.state], ["paused", null, "running"]);
    await sleep(3000);
    const again = (await setStatus(t, ticket.id, "open")).sla.resolution;
    assert.equal(again.state, "running");
    const gained = ms(again.due_at) - ms(ticket.sla.resolution.due_at);
    assert.ok(gained >= 2500 && gained <= 6000, `the break of 3 s moved the date by ${gained} ms`);
    const solved = (await setStatus(t, ticket.id, "solved")).sla;
    assert.deepEqual([solved.resolution.state, solved.first_response.state], ["met", "met"]);
    assert.ok(solved.resolution.completed_at);
    const reopened = (await setStatus(t, ticket.id, "open")).sla.resolution;
    assert.deepEqual([reopened.state, reopened.completed_at], ["running", null]);
  });

  it("M7: a new priority brings its own target, and the used time stays used", async () => {
    const t = await withPolicy(600, 3600);
    const ticket = await newTicket(t.admin, { priority: "low" });
    assert.equal(ticket.sla.resolution.target_seconds, 200_000);
    await sleep(2000);
    const { sla } = ok(await t.admin.patch<Ticket>(`/tickets/${ticket.id}`, { priority: "urgent" }));
    assert.equal(sla.resolution.target_seconds, 3600);
    near(sla.resolution.due_at, ms(ticket.created_at) + 3_600_000, "counted from the creation, not from the change");
    ok(await t.admin.put("/sla-policy", policy(60, 120)));
    assert.equal((await getTicket(t.admin, ticket.id)).sla.resolution.due_at, sla.resolution.due_at, "a new policy moved the date of an old ticket");
  });
});

describe("missed targets", () => {
  it("M7: are noticed in time, once, and everybody hears it", async () => {
    const t = await withPolicy(2, 4);
    const ws = await live(t.admin, "tickets");
    const tickets = await Promise.all(Array.from({ length: 10 }, () => urgent(t)));
    for (const ticket of tickets) {
      const { sla } = await breached(t, ticket.id, "resolution", 4000 + MAX_DELAY_MS);
      for (const [name, c] of Object.entries(sla)) {
        const late = ms(c.breached_at) - ms(ticket.sla[name as keyof Ticket["sla"]].due_at);
        assert.ok(late >= 0 && late <= MAX_DELAY_MS, `${name} was noticed after ${late} ms`);
      }
    }
    await sleep(3000); // time for one too many
    const events = ws.messages.filter((m) => m.type === "sla.breached").map((m) => `${m.ticket_id} ${m.clock}`);
    assert.equal(events.length, 20, "each clock of each ticket gives one message");
    assert.equal(new Set(events).size, 20);
    await ws.close();
  });

  it("M7: do not happen if the work was done, paused or got less urgent", async () => {
    const t = await withPolicy(4, 4);
    const [solved, pending, calm, forgotten] = [await urgent(t), await urgent(t), await urgent(t), await urgent(t)];
    await setStatus(t, solved.id, "solved");
    await newComment(t.admin, pending.id);
    await setStatus(t, pending.id, "pending");
    ok(await t.admin.patch(`/tickets/${calm.id}`, { priority: "low" }));
    await breached(t, forgotten.id, "resolution", 4000 + MAX_DELAY_MS); // proves that the worker runs
    await sleep(2000);
    for (const x of [solved, pending, calm]) {
      const { sla } = await getTicket(t.admin, x.id);
      assert.deepEqual([sla.first_response.breached_at, sla.resolution.breached_at], [null, null], "an old alarm rang, and nobody checked whether it is still true");
    }
  });

  it("M7: stay in the record, also if the answer comes later", async () => {
    const t = await withPolicy(1, 1);
    const ticket = await urgent(t);
    const before = (await breached(t, ticket.id, "resolution", 1000 + MAX_DELAY_MS)).sla.resolution;
    await newComment(t.admin, ticket.id);
    const { sla } = await setStatus(t, ticket.id, "solved");
    assert.deepEqual([sla.first_response.state, sla.resolution.state, sla.resolution.breached_at], ["breached", "breached", before.breached_at]);
    assert.ok(sla.first_response.completed_at && sla.resolution.completed_at);
  });

  it("M7: are noticed although Redis has forgotten all alarms", { timeout: 120_000 }, async (ctx) => {
    const cmd = process.env.REDIS_FLUSH_CMD?.trim();
    if (!cmd) return ctx.skip("REDIS_FLUSH_CMD is not set");
    const t = await withPolicy(5, 5);
    const tickets = await Promise.all(Array.from({ length: 5 }, () => urgent(t)));
    await run(cmd, { timeout: 30_000 });
    for (const x of tickets) await breached(t, x.id, "resolution", 65_000);
  });
});
