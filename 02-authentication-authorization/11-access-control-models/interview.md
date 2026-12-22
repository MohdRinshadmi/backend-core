# RBAC, ABAC and ReBAC — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is RBAC?
2. Role or permission?
3. What is least privilege?

## Intermediate

4. RBAC or ABAC?
5. Why check permissions and not roles in code?
6. How do you isolate tenants?

## Advanced

7. How would you design sharing as in Google Docs?
8. What is the "new enemy" problem?
9. Central policy service or library in each service?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Users get roles, and roles grant permissions.

**2.** A permission is one allowed action. A role is a named set of permissions.

**3.** Granting only the access required.

**4.** RBAC is simple and auditable. ABAC handles context, but is harder to understand. Most systems use roles with a few conditions.

**5.** New roles then need only configuration, and the code says what it protects.

**6.** A tenant ID on every row, a check in each query, and row-level security in the database as a second layer.

**7.** Relationship tuples with inheritance through folders and groups, as in Zanzibar, with caching and a way to avoid outdated decisions right after a change.

**8.** After removing someone's access, an outdated cache or replica still lets them see content added later. Zanzibar solves this with consistency tokens.

**9.** Central: one truth, but an extra call and a critical dependency. Library or sidecar with distributed policies: fast and robust, with a short delay in updates.

</details>
