/**
 * A small policy engine: roles grant permissions, conditions narrow them, deny by default.
 * Run: npx tsx 02-authentication-authorization/11-access-control-models/code/policy.ts
 */
import assert from "node:assert/strict";

type User = { id: number; tenant: string; roles: string[] };
type Invoice = { id: number; tenant: string; ownerId: number; amount: number; status: "draft" | "sent" };
type Action = "invoice:read" | "invoice:edit" | "invoice:approve";
type Rule = { action: Action; when?: (u: User, i: Invoice) => boolean };

const isOwner = (u: User, i: Invoice) => i.ownerId === u.id;
const ROLES: Record<string, Rule[]> = {
  member: [{ action: "invoice:read", when: isOwner }, { action: "invoice:edit", when: (u, i) => isOwner(u, i) && i.status === "draft" }],
  auditor: [{ action: "invoice:read" }],
  manager: [
    { action: "invoice:read" },
    { action: "invoice:approve", when: (u, i) => i.amount <= 10_000 && !isOwner(u, i) }, // no self-approval
  ],
};

export function can(user: User, action: Action, invoice: Invoice): boolean {
  if (user.tenant !== invoice.tenant) return false; // tenant isolation beats every role
  return user.roles.some((r) => (ROLES[r] ?? []).some((rule) => rule.action === action && (rule.when?.(user, invoice) ?? true)));
}

const ada: User = { id: 1, tenant: "acme", roles: ["member"] };
const bob: User = { id: 2, tenant: "acme", roles: ["member", "manager"] };
const eve: User = { id: 3, tenant: "evil", roles: ["manager", "auditor"] };
const inv: Invoice = { id: 7, tenant: "acme", ownerId: 1, amount: 900, status: "draft" };

const cases: [string, boolean, boolean][] = [
  ["owner edits a draft", can(ada, "invoice:edit", inv), true],
  ["owner edits a sent invoice", can(ada, "invoice:edit", { ...inv, status: "sent" }), false],
  ["member reads someone else's", can(ada, "invoice:read", { ...inv, ownerId: 9 }), false],
  ["manager approves", can(bob, "invoice:approve", inv), true],
  ["manager approves their own", can(bob, "invoice:approve", { ...inv, ownerId: 2 }), false],
  ["manager approves over the limit", can(bob, "invoice:approve", { ...inv, amount: 10_001 }), false],
  ["another tenant's manager reads", can(eve, "invoice:read", inv), false],
  ["unknown role", can({ ...ada, roles: ["typo"] }, "invoice:read", inv), false],
];
for (const [name, actual, expected] of cases) {
  console.log(`${actual ? "ALLOW" : "DENY "} ${name}`);
  assert.equal(actual, expected, name);
}
