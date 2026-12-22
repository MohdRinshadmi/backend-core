# Topic 11 — RBAC, ABAC and ReBAC

> An access-control model is how you answer "may this subject do this action on this object?" without scattering `if` statements across the codebase.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

Who may enter a room in a **hospital**?

- **ACL**: a list of names on every door.
- **RBAC**: "Nurses may enter wards." Your job title decides.
- **ABAC**: "Nurses may enter *their own* ward *during their shift*." Title plus circumstances.
- **ReBAC**: "The doctor *treating this patient*, and that patient's relatives, may enter." Relationships decide.

A real hospital uses all of them, and so do most real systems.

## The models

| Model | Decision based on | Example | Breaks down when |
|---|---|---|---|
| ACL | A list on each object | "Ada and Bob may edit doc 7" | There are millions of objects |
| **RBAC** | The user's role | "Editors may publish" | Rules depend on the object |
| **ABAC** | Attributes of user, object, context | "Same department, office hours" | Nobody can predict the outcome |
| **ReBAC** | Relationships in a graph | "Viewers of the folder can view its files" | You need attributes as well |

Real systems combine them: roles for broad permissions, ownership or relationships for objects, attributes for special conditions.

## RBAC done well

Check **permissions**, not roles:

```ts
if (user.role === "admin" || user.role === "manager") …   // every new role means editing this line
if (can(user, "invoice:approve", invoice)) …              // roles are configuration
```

**Role explosion** is the sign RBAC is being stretched: `editor-france`, `editor-france-finance`. Those suffixes are attributes. Move them out of the role name.

## ReBAC

Google's Zanzibar paper made this popular, and OpenFGA and SpiceDB implement it. Facts are stored as tuples:

```
folder:reports # viewer @ group:finance#member
doc:q3         # parent @ folder:reports
rule: a viewer of a doc's parent is a viewer of the doc
```

"Can Ada view doc q3?" becomes a graph search: Ada → finance → folder → doc. Use it when sharing and nesting are central to the product.

## Multi-tenancy

Tenant isolation is the most important rule in a SaaS. Enforce it in more than one layer:

```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON invoices USING (tenant_id = current_setting('app.tenant_id')::bigint);
-- per request, inside the transaction: SET LOCAL app.tenant_id = '42';
```

If a developer forgets `WHERE tenant_id = …`, the database still refuses. Table owners and superusers bypass these policies, so the app must connect as an ordinary role.

## In production

- **Lists are harder than checks.** You cannot load a million rows and filter in memory. The policy has to become part of the query.
- Put decisions in one module so they can be tested and audited.
- Record who granted what and when. Review access regularly.
- Caching decisions speeds things up and delays revocation. Choose the delay on purpose.

## Common mistakes

- Checking the role in the UI only.
- A superuser flag with no audit trail.
- Returning objects and letting the frontend hide the forbidden ones.

## Advantages and disadvantages

**Advantages**

- Rules in one place can be read, tested and audited.
- New roles become configuration, not code changes.

**Disadvantages**

- A model too simple leads to hundreds of roles. One too powerful leads to rules nobody can predict.
- Every list, search and export must obey the same rules.

## When to use it, and when not

**Use it when**

- **RBAC**: a few clear job functions. Start here.
- **ABAC**: decisions depend on amount, region, time or status.
- **ReBAC**: sharing, folders, teams and nesting are the product.

**Avoid it when**

- Do not bring in a policy engine for an app with two roles.
- Do not write `if (user.role === …)` throughout the code, even in a small app. Use one `can()` function.

## Interview questions

**RBAC or ABAC?** Start with RBAC plus ownership checks. Add attributes when rules genuinely depend on context.

**How would you build Google Docs sharing?** Relationship tuples, with inheritance through folders and groups.

## Exercises

1. Extend the code with "managers can approve invoices up to £10,000 in their own region".
2. Write a test matrix of role × action × ownership. Which cells matter most?

<details><summary>Answers</summary>

1. Add a permission with a condition comparing `amount` and `region`.
2. The denied cells. Positive cases get noticed when they break; missing denials do not.
</details>

## Summary

RBAC grants permissions through roles, ABAC decides from attributes, ReBAC follows relationships. Start with roles plus ownership behind one `can(user, action, object)` function that denies by default. Check permissions, not role names. Enforce tenant isolation at more than one layer.

## Quiz

1. What does RBAC base decisions on?
2. What is the sign that RBAC is overstretched?
3. Which model suits document sharing?
4. Should code check roles or permissions?
5. What should the default answer be?

<details><summary>Quiz answers</summary>

1. The user's role.
2. Role explosion: roles with suffixes such as region or department.
3. ReBAC.
4. Permissions.
5. Deny.

</details>

## Runnable code

- [code/policy.ts](code/policy.ts): Roles with conditions, tenant isolation, separation of duties and deny by default, checked as a table

---

← [API Keys and Service Authentication](../10-service-authentication/) · [Module index](../) →
