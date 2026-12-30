/** Milestone M5: our books, the books of the bank, and every line that does not agree. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { env, expectProblem, expectStatus, requireService, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { books, command, csv, deposit, FakeBank, newIban, newPerson, ok, operator, richPerson, runCommand, sleep, type Difference, type Line, type Person, type Reconciliation, type Transfer } from "./helpers.ts";

const TIMEOUT_MS = Number(env("HTTP_TIMEOUT_MS", "1000"));
let bank: FakeBank;
before(async () => { await requireService(); bank = await FakeBank.start(); });
after(() => bank?.close());
const start = async (settlement_id: string) => ok(await operator.post<Reconciliation>("/reconciliations", { settlement_id }), 202);
const finished = (id: string, timeoutMs = 60_000) => waitFor(async () => { const r = ok(await operator.get<Reconciliation>(`/reconciliations/${id}`)); return r.status !== "running" && r; }, { timeoutMs, intervalMs: 200, what: `reconciliation ${id} to end` });
const reconcile = async (settlement: string) => finished((await start(settlement)).id);
async function differences(id: string): Promise<Difference[]> {
  const out: Difference[] = [];
  let cursor: string | null = "";
  while (cursor !== null) { const page: { data: Difference[]; next_cursor: string | null } = ok(await operator.get(`/reconciliations/${id}/differences?limit=100${cursor && `&cursor=${encodeURIComponent(cursor)}`}`)); out.push(...page.data); cursor = page.next_cursor; }
  return out;
}
const line = (d: { bank_reference: string; amount: { amount_minor: number } }): Line => ({ type: "deposit", reference: d.bank_reference, amount_minor: d.amount.amount_minor });
/** Three deposits of one day at the bank. */
async function newDay(): Promise<{ day: string; p: Person; lines: [Line, Line, Line] }> {
  const [day, p] = [uniq("day"), await newPerson()];
  const list = [await deposit(p, 1_000, { settlement_id: day }), await deposit(p, 2_000, { settlement_id: day }), await deposit(p, 3_000, { settlement_id: day })].map(line);
  return { day, p, lines: list as [Line, Line, Line] };
}

describe("a settlement", () => {
  it("that agrees is boring", async () => {
    const { day, lines } = await newDay();
    bank.file(day, lines);
    const r = await reconcile(day);
    assert.deepEqual([r.status, r.failure, r.lines_total, r.lines_done, r.matched, r.differences], ["done", null, 3, 3, 3, 0]);
  });

  it("shows every kind of difference, and changes nothing", async () => {
    const { day, p, lines: [a, b, c] } = await newDay();
    const ghost: Line = { type: "deposit", reference: uniq("ghost"), amount_minor: 777 };
    bank.file(day, [a, a, { ...b, amount_minor: 2_001 }, ghost]);
    const r = await reconcile(day);
    assert.deepEqual([r.status, r.matched, r.differences], ["done", 1, 4]);
    const found = (await differences(r.id)).map((d) => [d.kind, d.bank_reference, d.ledger_amount?.amount_minor ?? null, d.bank_amount?.amount_minor ?? null]).sort();
    assert.deepEqual(found, [["amount_differs", b.reference, 2_000, 2_001], ["duplicate_at_bank", a.reference, 1_000, 1_000], ["missing_at_bank", c.reference, 3_000, null], ["missing_in_ledger", ghost.reference, null, 777]]);
    assert.equal(ok(await operator.get<{ data: Difference[] }>(`/reconciliations/${r.id}/differences?kind=missing_at_bank`)).data.length, 1);
    assert.equal(await p.balance(), 6_000, "a computer finds differences, and a person decides");
    // A second time gives the same result, and not twice as many differences.
    const again = await reconcile(day);
    assert.deepEqual([again.matched, again.differences], [1, 4]);
  });

  it("is compared once at a time", async () => {
    const { day, lines } = await newDay();
    bank.files.set(day, () => ({ body: csv(lines), delayMs: Math.min(800, TIMEOUT_MS * 0.6) }));
    const first = await start(day);
    expectProblem(await operator.post("/reconciliations", { settlement_id: day }), 409, "reconciliation_running");
    assert.equal((await finished(first.id)).status, "done");
  });
});

describe("the file", () => {
  it("may need several attempts", async () => {
    const { day, lines } = await newDay();
    const right = { body: csv(lines) };
    bank.files.set(day, (n) => [{ status: 500 }, { destroy: true }, { ...right, delayMs: TIMEOUT_MS * 3 }, right][n - 1] ?? right);
    const r = await reconcile(day);
    assert.deepEqual([r.status, r.matched, r.differences], ["done", 3, 0]);
    const times = bank.downloads.filter((d) => d.settlement === day).map((d) => d.at);
    assert.equal(times.length, 4);
    assert.ok(times[1]! - times[0]! >= 80, "wait a little before the next attempt");
    assert.ok(times[3]! - times[2]! < TIMEOUT_MS * 3, "do not wait for a file that is too slow");
  });

  it("is worth nothing without its end", async () => {
    const { day, lines } = await newDay();
    const whole = csv(lines);
    bank.files.set(day, (n) => ({ body: n === 1 ? whole.slice(0, whole.indexOf("\nend,") - 5) : whole }));
    const r = await reconcile(day);
    assert.deepEqual([r.status, r.differences], ["done", 0], "the second file was complete");
    const broken = await newDay();
    bank.files.set(broken.day, () => ({ body: csv(broken.lines, "end,3,6001,EUR\n") }));
    const never = await reconcile(broken.day);
    assert.deepEqual([never.status, never.failure, never.differences], ["failed", "file_incomplete", 0]);
  });

  it("that does not exist is asked for once", async () => {
    const day = uniq("day");
    const r = await reconcile(day);
    assert.deepEqual([r.status, r.failure], ["failed", "file_unavailable"]);
    assert.equal(bank.downloads.filter((d) => d.settlement === day).length, 1);
    expectProblem(await operator.get("/reconciliations/unknown"), 404, "not_found");
  });

  it("can have 50,000 lines, and a worker that dies in the middle", async (t) => {
    const { day, lines } = await newDay();
    const many: Line[] = Array.from({ length: 49_997 }, (_, i) => ({ type: "deposit", reference: `${day}-ghost-${i}`, amount_minor: 1 + (i % 500) }));
    bank.file(day, [...many.slice(0, 20_000), ...lines, ...many.slice(20_000)]);
    const [{ id }, kill, started] = [await start(day), command("RECONCILER_KILL_CMD"), performance.now()];
    if (kill) {
      await waitFor(async () => ok(await operator.get<Reconciliation>(`/reconciliations/${id}`)).lines_done > 0, { timeoutMs: 30_000, intervalMs: 50, what: "the first lines" });
      await runCommand(kill);
    }
    const r = await finished(id, 180_000);
    t.diagnostic(`${Math.round((performance.now() - started) / 1000)} s${kill ? ", with a worker that was killed" : ". Set RECONCILER_KILL_CMD to kill the worker, too"}`);
    assert.deepEqual([r.status, r.lines_total, r.lines_done, r.matched, r.differences], ["done", 50_000, 50_000, 3, 49_997]);
  });
});

describe("a payout", () => {
  const amounts = { ok: 11_001, lost: 11_002, refused: 11_003, forgotten: 11_004 };
  async function payout(amount: number): Promise<{ p: Person; id: string; iban: string }> {
    const [p, iban] = [await (await richPerson(50_000, { display_name: "Ann Author" })).enroll(), newIban()];
    expectProblem(await p.pay({ type: "bank_account" }, amount), 409, "bank_account_missing");
    expectStatus(await p.put("/me/bank-account", { iban, code: p.code() }), 200);
    const t = ok(await p.pay({ type: "bank_account" }, amount), 201);
    assert.equal(t.status, "needs_confirmation", "a payout always needs a confirmation");
    const sent = ok(await p.confirm(t.id, { code: p.code() }));
    assert.ok(["processing", "completed"].includes(sent.status));
    return { p, id: t.id, iban };
  }
  const decided = (p: Person, id: string) => waitFor(async () => { const t = ok(await p.get<Transfer>(`/transfers/${id}`)); return t.status !== "processing" && t; }, { timeoutMs: 30_000, what: "the bank to decide" });

  it("reaches the bank once, although its answers get lost", async () => {
    bank.payoutMood.set(amounts.lost, (n) => (["error", "takes_and_drops", "silent"] as const)[n - 1] ?? "ok");
    const { p, id, iban } = await payout(amounts.lost);
    assert.equal(await p.balance(), 50_000 - amounts.lost, "the money has left the wallet, also while the bank is silent");
    assert.equal((await decided(p, id)).status, "completed");
    const made = [...bank.payouts.values()].filter((x) => x.reference === id);
    assert.deepEqual(made.map((x) => [x.iban, x.account_holder, x.amount_minor]), [[iban, "Ann Author", amounts.lost]]);
    const tries = bank.attempts.filter((a) => a.reference === id);
    assert.equal(tries.length, 4);
    assert.equal(new Set(tries.map((a) => a.key)).size, 1);
    await books();
  });

  it("comes back if the bank refuses it", async () => {
    bank.payoutMood.set(amounts.refused, () => "refuse");
    const { p, id } = await payout(amounts.refused);
    assert.equal((await decided(p, id)).status, "returned");
    await waitFor(async () => (await p.balance()) === 50_000, { timeoutMs: 10_000, what: "the money to be back" });
    assert.equal(bank.attempts.filter((a) => a.reference === id).length, 1);
    const list = await p.all<{ direction: string; amount: { amount_minor: number } }>("/wallet/entries");
    assert.deepEqual(list.slice(0, 2).map((e) => [e.direction, e.amount.amount_minor]), [["in", amounts.refused], ["out", amounts.refused]], "a correction is a new entry. The old one stays");
  });

  it("is a part of the reconciliation", async () => {
    const [good, lost] = [await payout(amounts.ok), await payout(amounts.forgotten)];
    for (const x of [good, lost]) assert.equal((await decided(x.p, x.id)).status, "completed");
    await sleep(500);
    bank.file(bank.settlement, [...bank.payouts.values()].filter((x) => x.reference !== lost.id).map((x) => ({ type: "payout", reference: x.reference, amount_minor: x.amount_minor })));
    const r = await reconcile(bank.settlement);
    const [d, ...more] = await differences(r.id);
    assert.equal(more.length, 0);
    assert.deepEqual([d!.kind, d!.type, d!.bank_reference, d!.ledger_amount?.amount_minor], ["missing_at_bank", "payout", lost.id, amounts.forgotten]);
  });
});
