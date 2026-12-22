# Topic 08 — Broken Access Control

> Logged in does not mean allowed. Every request has to answer: may this user do this with this object?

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

A **hotel where the key card opens the front door**.

At the entrance everything is checked strictly. But upstairs, every card opens every room. Guest 204 tries 205 out of curiosity, and stands in a stranger's room (**IDOR**).

At check-in there is a form with name and arrival date. Somebody adds a line by hand: "Category: suite, price: 0". Reception types in everything that is written there (**mass assignment**).

And the door to the office says "Staff only", but it has no lock (**a hidden link is no protection**).

Guests were *identified* perfectly. Nobody asked what they *may do*.

## Why this is number one

In the OWASP Top 10, broken access control is in first place. The reasons:

- **Scanners hardly find it.** The answer is a normal 200, with the data of the wrong person.
- **Attacking takes no skill.** Change a number in the URL.
- **One forgotten line is enough**, and nothing looks broken.

The models (RBAC, ABAC, ReBAC) are in Module 02, Topic 11. This is about the mistakes when using them.

## 1. Foreign objects (IDOR)

```ts
app.get("/orders/:id", login, async (req, res) => {
  res.json(await db.order(req.params.id));                 // whose order is it?
});
```

*Insecure direct object reference*, in APIs also called BOLA. The solution: **the owner is part of the query**.

```ts
db.query("SELECT … FROM orders WHERE id = $1 AND owner = $2", [id, user.id]);   // nothing found → 404
```

That is better than loading first and checking afterwards. You cannot forget it between two lines, and it works for `UPDATE` and `DELETE` just the same.

**404 or 403?** 404, if even the existence is a secret. 403, if the user knows about the object but may not do this.

**Random IDs (UUID)** make guessing hard. They do not replace the check: IDs are in links, screenshots, logs and the answers of other routes.

## 2. Foreign fields (mass assignment)

```ts
await db.users.update(id, req.body);      // { "name": "Bob", "role": "admin" }
```

Whoever passes on the whole body lets the client write each column. Pick the fields by name, at best with a schema that refuses unknown ones. It also applies in the other direction: do not send back whole rows with `password_hash` and internal notes.

## 3. Foreign functions

`GET /admin/users` is not linked anywhere. Attackers find it all the same, in your JavaScript, in old documentation, or by guessing.

**Deny by default:** a route without a stated rule answers 403. Then a forgotten rule is a visible error, and not an invisible hole.

```ts
routes = wrap(route => (route.allow?.(user) ? route.handler(ctx) : 403));
```

## 4. The less obvious places

| Place | Typical mistake |
|---|---|
| Lists and search | Detail is checked, but the list shows everyone |
| Export, PDF, download link | Forgotten, because "it is only a file" |
| Nested: `/teams/1/docs/9` | Team 1 is checked, but not that document 9 belongs to it |
| GraphQL | Checked at the entrance, not at each field (Module 03, Topic 06) |
| WebSocket | Checked when connecting, not per message |
| Cache | Key without the user (Module 05) |
| Background job | Runs with all rights, on behalf of someone who has none |
| Several steps | Step 3 can be called without step 2 |

## Several customers in one database

With tenants, one forgotten `WHERE tenant_id = …` is a data leak between companies. Do not rely on memory:

- A data layer that always adds the tenant (Module 06, Topic 01).
- **Row-level security** in PostgreSQL: the database itself filters every query.

## Testing it

This is the most important part, as no scanner does it for you. A **table with user, route and expectation**:

```ts
["bob", "GET /orders/1", undefined, 404, "order of another"],
["bob", "PATCH /users/2", { role: "admin" }, 400, "make oneself admin"],
```

The script runs ten such lines against both versions. The careless one has 6 holes, the strict one none. Every new route gets its lines, and the pipeline checks that none is missing.

## In production

- Check in the service or the data layer, not only in the gateway. The gateway does not know who owns order 17.
- Roles from the server's session, never from the request.
- Log refusals. Many 403 and 404 in a row with consecutive IDs is someone trying things out. Limit it (Module 07, Topic 08).
- When rights are withdrawn, this has to take effect soon. Think of the lifetime of your tokens.

## Common mistakes

- Hiding the button and considering it done.
- `if (user.role = "admin")`. TypeScript and a linter help here.
- Checking on `GET` and forgetting `PATCH`.
- Trusting `X-User-Id` or `isAdmin` from the request.

## Advantages and disadvantages

**Advantages of central rules with a "no" by default**

- Forgotten rules are noticed at once.
- All rules can be read in one place.

**Disadvantages**

- More effort per route.
- Rules on single objects always need data, so they cannot be completely separated from the queries.

## When to use it, and when not

**Use it when**

- Every route, every job and every message. Public ones state explicitly that they are public.

**Avoid it when**

- There is no exception, only a conscious "everyone may".

## Interview questions

**What is an IDOR?** A user changes an ID in the request and gets a foreign object, because the server only checks the login and not the ownership.

**How do you test access rules?** With a matrix of users, routes and expected status that runs automatically, including the attempts that have to fail.

## Exercises

1. `DELETE /teams/5/members/9`: what must be checked?
2. An API uses UUIDs and therefore does without ownership checks. Name two ways in which an ID becomes known.

<details><summary>Answers</summary>

1. Logged in, admin of team 5, and that member 9 belongs to team 5 at all. Perhaps also that it is not the last admin.
2. A shared link, a screenshot for support, logs, the `Referer`, or a list in another route.
</details>

## Summary

Broken access control is the most common serious weakness, and scanners rarely see it. Put the owner into the query, pick fields by name, and deny routes without a rule. Think of lists, exports, nested objects, jobs and caches. Test with a table of users and expectations, above all the cases that have to be refused.

## Quiz

1. What does IDOR stand for?
2. What is mass assignment?
3. When 404 rather than 403?
4. Why are UUIDs not enough?
5. What does row-level security do?

<details><summary>Quiz answers</summary>

1. Insecure direct object reference: access to a foreign object through its ID.
2. The server takes over fields from the body that the client may not set.
3. If it should not be known that the object exists.
4. IDs become known. A secret address is not a permission.
5. The database filters rows by user or tenant by itself, for each query.

</details>

## Runnable code

- [code/access.ts](code/access.ts): The same API without and with access checks, and one table of expectations that tests every route as every user

---

← [Server-Side Request Forgery (SSRF)](../07-ssrf/) · [Dangerous Input](../09-dangerous-input/) →
