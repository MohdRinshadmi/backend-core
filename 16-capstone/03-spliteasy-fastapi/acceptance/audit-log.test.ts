/** Milestone M6: a history that cannot be changed without anybody noticing. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, expectProblem, expectStatus, request, requireService, statusCounts } from "../../tools/acceptance-kit.ts";
import {
  addExpense, auditLog, equally, exportGroup, expenseInput, newGroup, settle, tryExpense, trySettle, type AuditEntry, type Session,
} from "./helpers.ts";

before(() => requireService());

describe("the audit log", () => {
  it("records who did what, in a chain that anybody can check", async () => {
    const { id, people } = await newGroup(3);
    const [owner, ben, cleo] = people as [Session, Session, Session];
    const expense = await addExpense(ben, id, 1000, equally(owner));
    const wrong = await addExpense(ben, id, 5000, equally(owner), { description: "Ümläute, \"quotes\" and 🍕" });
    expectStatus(await api.post(`/groups/${id}/expenses/${wrong.id}/void`, { token: owner.token }), 200);
    const s = await settle(owner, ben, id, 1000, "cash");
    const file = await exportGroup(ben, id);
    expectStatus(await api.delete(`/groups/${id}/members/${cleo.user.id}`, { token: owner.token }), 204);
    const log = await auditLog(owner, id);
    const seen = log.map((r) => [r.action, r.actor_id, r.subject_id]);
    const expected: [string, Session, string][] = [
      ["group.created", owner, id], ["member.joined", ben, ben.user.id], ["member.joined", cleo, cleo.user.id], ["expense.created", ben, expense.id], ["expense.created", ben, wrong.id],
      ["expense.voided", owner, wrong.id], ["settlement.created", owner, s.id], ["settlement.succeeded", owner, s.id], ["export.created", ben, file.id], ["member.removed", owner, cleo.user.id],
    ];
    assert.deepEqual(seen, expected.map(([action, actor, subject]) => [action, actor.user.id, subject]));
    for (const r of log) assert.ok(Math.abs(Date.parse(r.at) - Date.now()) < 120_000 && r.at.endsWith("Z"));
  });

  it("does not fork when many people write at once", async () => {
    const { id, people } = await newGroup(3);
    assert.deepEqual(statusCounts(await burst(50, (i) => tryExpense(people[i % 3]!, id, expenseInput(people[i % 3]!, 300, equally(...people))))), { "201": 50 });
    const log = await auditLog(people[0]!, id); // checks seq, prev_hash and hash of every entry
    assert.equal(log.filter((r) => r.action === "expense.created").length, 50);
  });

  it("has no entry for something that did not happen", async () => {
    const { id, people } = await newGroup(2);
    const [alex, ben] = people as [Session, Session];
    const before = (await auditLog(alex, id)).length;
    expectProblem(await tryExpense(alex, id, expenseInput(alex, 100, { type: "exact", participants: [{ user_id: ben.user.id, amount_minor: 99 }] })), 422, "split_does_not_add_up");
    expectProblem(await trySettle(ben, alex, id, 100, "cash"), 409, "amount_exceeds_debt");
    assert.equal((await auditLog(alex, id)).length, before);
  });

  it("offers no way to change it", async () => {
    const { id, people: [owner] } = await newGroup(1);
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) expectProblem(await request(method, `/groups/${id}/audit-log`, { token: owner!.token }), 405, "method_not_allowed");
  });

  it("contains no email addresses and no tokens", async () => {
    const { id, people } = await newGroup(2);
    const text = JSON.stringify((await api.get<{ data: AuditEntry[] }>(`/groups/${id}/audit-log`, { token: people[0]!.token })).body);
    for (const p of people) for (const secret of [p.user.email, p.token]) assert.ok(!text.includes(secret));
  });
});
