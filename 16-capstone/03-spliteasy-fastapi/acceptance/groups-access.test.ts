/** A group is a closed room. Each test is named after the milestone from which it can pass. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, collectPages, expectInvalid, expectProblem, expectStatus, request, requireService, statusCounts, uniq } from "../../tools/acceptance-kit.ts";
import { accept, addExpense, equally, expectFields, expenseInput, invite, newGroup, newUser, settle, type Group, type Session } from "./helpers.ts";

before(() => requireService());
const remove = (who: Session, groupId: string, person: Session) => api.delete(`/groups/${groupId}/members/${person.user.id}`, { token: who.token });

describe("M1: a group", () => {
  it("M1: is created with its owner", async () => {
    const alex = await newUser("Alex");
    const res = await api.post<Group>("/groups", { token: alex.token, json: { name: "Flat 3", currency: "EUR" } });
    expectStatus(res, 201);
    expectFields(res.body, "id name currency members created_at");
    assert.ok(res.headers.get("location")?.endsWith(`/groups/${res.body.id}`));
    assert.deepEqual(res.body.members, [{ user_id: alex.user.id, display_name: "Alex", role: "owner" }]);
    const mine = await collectPages<Group>("/groups", { token: alex.token });
    assert.deepEqual(mine.map((g) => g.id), [res.body.id]);
  });

  it("M1: needs a name and a real currency", async () => {
    const { token } = await newUser();
    expectInvalid(await api.post("/groups", { token, json: { name: "", currency: "XYZ", owner: "me" } }), "name", "currency", "owner");
    expectInvalid(await api.post("/groups", { token, json: { name: "Flat", currency: "eur" } }), "currency");
  });
});

describe("M1: invitations", () => {
  it("M1: let one person in, once", async () => {
    const { id, people: [owner] } = await newGroup(1);
    const [ben, cleo] = await Promise.all([newUser(), newUser()]);
    const token = await invite(owner!, id);
    expectProblem(await accept(undefined, token), 401, "unauthenticated");
    const joined = await accept(ben, token);
    expectStatus(joined, 200);
    assert.deepEqual(joined.body.members.map((m) => [m.user_id, m.role]).sort(), [[owner!.user.id, "owner"], [ben.user.id, "member"]].sort());
    expectProblem(await accept(cleo, token), 404, "invitation_not_found");
    expectProblem(await accept(cleo, "made-up"), 404, "invitation_not_found");
  });

  it("M1: cannot be used twice at the same moment", async () => {
    const { id, people: [owner] } = await newGroup(1);
    const crowd = await Promise.all(Array.from({ length: 8 }, () => newUser()));
    const token = await invite(owner!, id);
    assert.deepEqual(statusCounts(await burst(8, (i) => accept(crowd[i], token))), { "200": 1, "404": 7 });
  });

  it("M1: are not wasted by somebody who is in the group already", async () => {
    const { id, people } = await newGroup(2);
    const token = await invite(people[0]!, id);
    expectProblem(await accept(people[1]!, token), 409, "already_member");
    expectStatus(await accept(await newUser(), token), 200);
  });
});

describe("M1: access", () => {
  // Every route below /groups/{group_id}, with the milestone that adds it. A new route belongs into this list.
  const routes: Record<string, [method: string, path: string, json?: object][]> = {
    M1: [["GET", ""], ["POST", "/invitations"], ["DELETE", "/members/USER"]],
    M2: [["GET", "/expenses"], ["POST", "/expenses", { amount: "nonsense" }], ["GET", "/expenses/x"], ["POST", "/expenses/x/void"], ["GET", "/ledger"], ["GET", "/balances"]],
    M4: [["GET", "/settlements"], ["POST", "/settlements", { amount: "nonsense" }], ["GET", "/settlements/x"]],
    M6: [["GET", "/audit-log"]],
    M7: [["POST", "/exports"], ["GET", "/exports/x"]],
  };
  for (const [milestone, list] of Object.entries(routes)) {
    it(`${milestone}: is refused on every route for guests and strangers`, async () => {
      const [{ id, people }, stranger] = await Promise.all([newGroup(2), newUser()]);
      for (const [method, path, json] of list) {
        const url = `/groups/${id}${path.replace("USER", people[1]!.user.id)}`;
        const opts = { json, idempotencyKey: uniq("key") };
        expectProblem(await request(method, url, opts), 401, "unauthenticated");
        // 404 and not 422, although the body is wrong: a stranger must not learn that the group exists.
        expectProblem(await request(method, url, { ...opts, token: stranger.token }), 404, "not_found");
      }
      assert.equal((await api.get<Group>(`/groups/${id}`, { token: people[0]!.token })).body.members.length, 2, "a stranger changed something");
    });
  }

  it("M2: hides an existing expense from strangers", async () => {
    const [{ id, people: [owner] }, stranger] = await Promise.all([newGroup(1), newUser()]);
    const expense = await addExpense(owner!, id, 1000, equally(owner!));
    expectProblem(await api.get(`/groups/${id}/expenses/${expense.id}`, { token: stranger.token }), 404, "not_found");
    expectProblem(await api.post(`/groups/${id}/expenses/${expense.id}/void`, { token: stranger.token }), 404, "not_found");
  });

  it("M2: does not work through the door of another group", async () => {
    const [mine, theirs] = await Promise.all([newGroup(1), newGroup(1)]);
    const [alex, ben] = [mine.people[0]!, theirs.people[0]!];
    const expense = await addExpense(ben, theirs.id, 1000, equally(ben));
    // Alex is a member of the group in the path, but the expense belongs to another one.
    expectProblem(await api.get(`/groups/${mine.id}/expenses/${expense.id}`, { token: alex.token }), 404, "not_found");
    expectProblem(await api.post(`/groups/${mine.id}/expenses/${expense.id}/void`, { token: alex.token }), 404, "not_found");
    expectInvalid(await api.post(`/groups/${mine.id}/expenses`, { token: alex.token, json: expenseInput(ben, 1000, equally(alex, ben)) }), "paid_by", "split.participants[1].user_id");
  });

  it("M1: ends when somebody leaves", async () => {
    const { id, people } = await newGroup(3);
    const [owner, ben, cleo] = people as [Session, Session, Session];
    expectProblem(await remove(ben, id, cleo), 403, "forbidden");
    expectProblem(await remove(owner, id, owner), 409, "owner_cannot_leave");
    expectStatus(await remove(ben, id, ben), 204);
    expectStatus(await remove(owner, id, cleo), 204);
    for (const gone of [ben, cleo]) expectProblem(await api.get(`/groups/${id}`, { token: gone.token }), 404, "not_found");
    assert.equal((await api.get<Group>(`/groups/${id}`, { token: owner.token })).body.members.length, 1);
  });

  it("M4: is kept until all debts are settled", async () => {
    const { id, people } = await newGroup(2);
    const [owner, ben] = people as [Session, Session];
    await addExpense(owner, id, 1000, equally(owner, ben));
    expectProblem(await remove(ben, id, ben), 409, "balance_not_settled");
    expectProblem(await remove(owner, id, ben), 409, "balance_not_settled");
    await settle(ben, owner, id, 500, "cash");
    expectStatus(await remove(ben, id, ben), 204);
  });
});
