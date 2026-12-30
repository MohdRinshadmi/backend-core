/** Milestones M2 and M3: not one cent appears or disappears. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, collectPages, expectInvalid, expectProblem, expectStatus, requireService, statusCounts } from "../../tools/acceptance-kit.ts";
import {
  addExpense, balancesOf, equally, EXPENSE_FIELDS, expectFields, expenseInput, ledgerOf, newGroup, settle, tryExpense, type Expense, type Session,
} from "./helpers.ts";

before(() => requireService());
const amounts = (e: Expense) => e.shares.map((s) => s.amount_minor);
const split = (type: "exact" | "percentage" | "weights", people: Session[], values: number[]) => {
  const field = { exact: "amount_minor", percentage: "basis_points", weights: "weight" }[type];
  return { type, participants: values.map((v, i) => ({ user_id: people[i]!.user.id, [field]: v })) };
};

/** The rule of the contract: round down, then give the rest to the largest cut-off fractions, in the order of the request. */
function expectedShares(amount: number, weights: number[]): number[] {
  const total = BigInt(weights.reduce((a, b) => a + b));
  const exact = weights.map((w) => BigInt(amount) * BigInt(w));
  const shares = exact.map((x) => Number(x / total));
  const rest = amount - shares.reduce((a, b) => a + b);
  const order = exact.map((x, i) => ({ i, cut: x % total })).sort((a, b) => (a.cut === b.cut ? a.i - b.i : a.cut > b.cut ? -1 : 1));
  for (const { i } of order.slice(0, rest)) shares[i]!++;
  return shares;
}

describe("splitting", () => {
  it("follows the rounding rule to the cent", async () => {
    const { id, people } = await newGroup(3);
    const [alex] = people as [Session];
    const cases: [amount: number, split: object, shares: number[]][] = [
      [100, equally(...people), [34, 33, 33]],
      [101, equally(...people), [34, 34, 33]],
      [2, equally(...people), [1, 1, 0]],
      [1, equally(alex), [1]],
      [1000, split("exact", people, [999, 1, 0]), [999, 1, 0]],
      [1000, split("percentage", people, [3333, 3333, 3334]), [333, 333, 334]],
      [99, split("percentage", people, [5000, 2500, 2500]), [49, 25, 25]],
      [100, split("weights", people, [1, 1, 5]), [14, 14, 72]],
      [1_000_000_000, split("weights", people, [997, 991, 983]), expectedShares(1_000_000_000, [997, 991, 983])],
    ];
    for (const [amount, how, shares] of cases) {
      const expense = await addExpense(alex, id, amount, how);
      assert.deepEqual(amounts(expense), shares, `${amount} with ${JSON.stringify(how)}`);
    }
  });

  it("always adds up, for 60 random expenses", async () => {
    const { id, people } = await newGroup(5);
    const expected = people.map(() => 0);
    const random = (max: number) => 1 + Math.floor(Math.random() * max);
    for (let n = 0; n < 60; n++) {
      const amount = random(n % 2 ? 50 : 10_000_000);
      const count = random(5);
      const weights = Array.from({ length: count }, () => random(1000));
      const payer = random(5) - 1;
      const expense = await addExpense(people[payer]!, id, amount, split("weights", people, weights));
      const shares = expectedShares(amount, weights);
      assert.deepEqual(amounts(expense), shares, `amount ${amount}, weights ${weights.join(", ")}`);
      expected[payer]! += amount;
      shares.forEach((s, i) => { expected[i]! -= s; });
    }
    const balances = await balancesOf(people[0]!, id);
    assert.deepEqual(people.map((p) => balances.of(p)), expected);
  });

  it("refuses what does not add up, and leaves no trace", async () => {
    const { id, people } = await newGroup(3);
    const [alex] = people as [Session];
    for (const how of [split("exact", people, [500, 499]), split("exact", people, [500, 501]), split("percentage", people, [3333, 3333, 3333])]) {
      expectProblem(await tryExpense(alex, id, expenseInput(alex, 1000, how)), 422, "split_does_not_add_up");
    }
    expectProblem(await tryExpense(alex, id, expenseInput(alex, 1000, equally(alex), { amount: { amount_minor: 1000, currency: "USD" } })), 422, "currency_mismatch");
    assert.deepEqual(await ledgerOf(alex, id), []);
    assert.deepEqual(await collectPages(`/groups/${id}/expenses`, { token: alex.token }), []);
  });

  it("accepts only whole numbers", async () => {
    const { id, people: [alex] } = await newGroup(1);
    for (const amount_minor of [10.5, "1000", 0, -5, 1_000_000_001, null, true]) {
      expectInvalid(await tryExpense(alex!, id, expenseInput(alex!, 1, equally(alex!), { amount: { amount_minor, currency: "EUR" } })), "amount.amount_minor");
    }
  });

  it("names the exact place of a mistake", async () => {
    const { id, people } = await newGroup(2);
    const [alex, ben] = people as [Session, Session];
    const twice = expectInvalid(await tryExpense(alex, id, expenseInput(alex, 100, equally(alex, ben, alex))), "split.participants[2].user_id");
    assert.equal(twice.code, "validation_failed");
    expectInvalid(await tryExpense(alex, id, expenseInput(alex, 100, split("percentage", people, [0, 10_001]))), "split.participants[0].basis_points", "split.participants[1].basis_points");
    expectInvalid(await tryExpense(alex, id, expenseInput(alex, 100, { type: "guess", participants: [] }, { occurred_on: "2027-02-30" })), "split.type", "occurred_on");
  });
});

describe("the ledger", () => {
  it("explains every balance", async () => {
    const { id, people } = await newGroup(3);
    const [alex, ben, cleo] = people as [Session, Session, Session];
    const expense = await addExpense(alex, id, 100, equally(alex, ben, cleo));
    expectFields(expense, EXPENSE_FIELDS);
    await addExpense(ben, id, 50, equally(cleo)); // Ben paid something for Cleo alone
    const entries = await ledgerOf(alex, id);
    assert.deepEqual(entries.map((e) => [e.type, e.postings.length]), [["expense", 3], ["expense", 2]]);
    assert.equal(entries[0]!.source_id, expense.id);
    assert.deepEqual(entries[0]!.postings.find((p) => p.user_id === alex.user.id)?.amount_minor, 66);
    const sums = new Map<string, number>();
    for (const p of entries.flatMap((e) => e.postings)) sums.set(p.user_id, (sums.get(p.user_id) ?? 0) + p.amount_minor);
    const balances = await balancesOf(cleo, id);
    for (const p of people) assert.equal(balances.of(p), sums.get(p.user.id) ?? 0);
    assert.deepEqual(people.map((p) => balances.of(p)), [66, 17, -83]);
  });

  it("has no entry for an expense that concerns only the payer", async () => {
    const { id, people: [alex] } = await newGroup(2);
    const expense = await addExpense(alex!, id, 1000, equally(alex!));
    assert.deepEqual(amounts(expense), [1000]);
    assert.deepEqual(await ledgerOf(alex!, id), []);
  });

  it("stays right when everybody adds expenses at the same time", async () => {
    const { id, people } = await newGroup(4);
    const results = await burst(60, (i) => tryExpense(people[i % 4]!, id, expenseInput(people[i % 4]!, 400, equally(...people))));
    assert.deepEqual(statusCounts(results), { "201": 60 });
    const balances = await balancesOf(people[0]!, id);
    assert.deepEqual(people.map((p) => balances.of(p)), [0, 0, 0, 0]);
    assert.equal((await ledgerOf(people[0]!, id)).length, 60);
  });

  it("corrects with an opposite entry instead of deleting", async () => {
    const { id, people } = await newGroup(3);
    const [owner, ben, cleo] = people as [Session, Session, Session];
    const expense = await addExpense(ben, id, 1000, equally(...people));
    const undo = (who: Session) => api.post<Expense>(`/groups/${id}/expenses/${expense.id}/void`, { token: who.token });
    expectProblem(await undo(cleo), 403, "forbidden");
    const results = await burst(10, () => undo(owner));
    assert.deepEqual(statusCounts(results), { "200": 1, "409": 9 });
    expectProblem(await undo(ben), 409, "already_voided");
    const [entry, opposite] = await ledgerOf(owner, id);
    assert.equal(opposite!.type, "expense_void");
    const flat = (e: typeof entry, sign: number) => e!.postings.map((p) => `${p.user_id} ${sign * p.amount_minor}`).sort();
    assert.deepEqual(flat(opposite, -1), flat(entry, 1));
    const balances = await balancesOf(owner, id);
    assert.ok(balances.balances.every((b) => b.amount_minor === 0));
    const after = (await api.get<Expense>(`/groups/${id}/expenses/${expense.id}`, { token: ben.token })).body;
    assert.equal(after.status, "voided");
    assert.ok(after.voided_at);
    for (const method of [api.put, api.patch, api.delete]) expectProblem(await method(`/groups/${id}/expenses/${expense.id}`, { token: ben.token }), 405, "method_not_allowed");
  });
});

describe("suggested transfers", () => {
  it("M4: settle everything, with fewer payments than people", async () => {
    const { id, people } = await newGroup(6);
    for (let i = 0; i < 12; i++) await addExpense(people[i % 4]!, id, 1000 + 377 * i, equally(...people.slice(i % 3)));
    const { suggested_transfers: transfers, balances } = await balancesOf(people[0]!, id);
    const open = balances.filter((b) => b.amount_minor !== 0).length;
    assert.ok(transfers.length > 0 && transfers.length < open, `${transfers.length} transfers for ${open} people`);
    const by = (userId: string) => people.find((p) => p.user.id === userId)!;
    for (const t of transfers) await settle(by(t.from_user_id), by(t.to_user_id), id, t.amount_minor, "cash");
    const after = await balancesOf(people[0]!, id);
    assert.ok(after.balances.every((b) => b.amount_minor === 0), "somebody still owes something");
    assert.deepEqual(after.suggested_transfers, []);
  });
});
