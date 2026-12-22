# Broken Access Control — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between authentication and authorization?
2. What is an IDOR?
3. What is mass assignment?

## Intermediate

4. Where in the code do the checks belong?
5. 403 or 404?
6. How do you separate tenants?

## Advanced

7. How do you make sure that no route is forgotten?
8. Why do scanners not find these mistakes?
9. How do you check rights for long lists efficiently?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Who are you, and what may you do? The first can be perfect and the second missing.

**2.** A foreign object can be reached through its ID, because ownership is not checked.

**3.** Fields from the body are written without selection, for example `role` or `price`.

**4.** Roles at the route, ownership in the query or the service. As close to the data as possible.

**5.** 404 if existence should remain hidden. 403 if the user knows about it but lacks the right.

**6.** `tenant_id` in each table, added automatically by the data layer or by row-level security, or separate schemas or databases. And tests across tenants.

**7.** Deny by default, rules stated at the route, and a test that compares the list of routes with the table of expectations.

**8.** Technically the answer is correct. Only someone who knows whose data it is can see the mistake.

**9.** Bring the rule into the query (join on rights, row-level security), or ask the permission service for the list of allowed IDs. Do not check each row individually.

</details>
