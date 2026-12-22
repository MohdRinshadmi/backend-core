# RBAC, ABAC and ReBAC — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Choose the model

**1.** RBAC; ReBAC; RBAC with ABAC conditions; ACL (owner, group, others).

**2.** Attributes were built into role names. Keep one role `editor`, and store region and level as attributes.

**3.** `order:read`, and `refund:create` with the condition `amount <= 5000` in pence.

## B. Build

**4.** Add `region` to both types, and extend the rule: `i.region === u.region && i.amount <= 10_000 && !isOwner(u, i)`. Add a denied case to the table.

**5.** So no rule can forget it. It applies before anything else.

**6.** Auditor or manager: `WHERE tenant_id = ?`. Member: `WHERE tenant_id = ? AND owner_id = ?`. Nobody else: no rows. Test that the list agrees with `can()`.

**7.** Wrap `can()`; on false, record user, action, object and time. Alert when one user collects many.

## C. Reason

**8.** No. Separation of duties: whoever requests must not approve. The script has a case for this.

**9.** Pages have random sizes or are empty, total counts leak hidden data, and you load data the user may not see.

**10.** Without denies: permitted, as any role may grant. With denies: a deny should win, and you must document that.
