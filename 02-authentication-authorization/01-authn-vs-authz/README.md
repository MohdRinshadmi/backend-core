# Topic 01 — Authentication vs Authorization

> Authentication (AuthN) proves who you are. Authorization (AuthZ) decides what you may do. They fail differently and belong in different places in your code.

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

An **airport**:

- **Authentication** is passport control. "Are you really Ada?" It happens once.
- **Authorization** is the boarding gate. "May Ada board *this* flight, in *this* seat?" It happens at every gate.

A genuine passport does not let you onto every plane. The most common API bug is an airport with excellent passport control and no one at the gates.

## The difference

| | Authentication | Authorization |
|---|---|---|
| Question | Who are you? | May you do this, to this object? |
| Happens | Once per session or request | On **every** operation |
| Fails with | 401 | 403, or 404 to hide existence |
| Based on | Password, passkey, token | Role, ownership, policy |
| Lives in | Middleware, gateway | Next to the business logic |

**Analogy:** passport control checks your identity. The boarding gate checks that you may board *this* flight. A valid passport does not get you onto every plane.

## Authentication factors

- **Something you know**: password, PIN
- **Something you have**: phone, security key
- **Something you are**: fingerprint, face

Multi-factor means factors of *different* kinds. A password plus a security question is one kind used twice.

## Where authorization goes wrong

The most common API vulnerability is simple: the code checks that you are logged in but not that the object is yours. This is **IDOR**, also called broken object-level authorization.

```ts
// Vulnerable: any logged-in user can read any invoice by changing the id
app.get("/invoices/:id", requireLogin, async (req, res) => {
  res.json(await db.one("SELECT * FROM invoices WHERE id = $1", [req.params.id]));
});

// Fixed: ownership is part of the query, so it cannot be forgotten later
app.get("/invoices/:id", requireLogin, async (req, res) => {
  const inv = await db.maybeOne(
    "SELECT * FROM invoices WHERE id = $1 AND account_id = $2", [req.params.id, req.user.accountId]);
  if (!inv) return res.status(404).end();
  res.json(inv);
});
```

Unguessable UUIDs reduce the damage but are not a fix. IDs leak through logs, links and referrers.

## Principles

- **Deny by default.** A route with no policy should refuse access.
- **Least privilege.** Grant the minimum, for people and services alike.
- **Check on the server.** Hiding a button is user experience, not security.
- **Check the fresh state.** A role copied into a long-lived token stays valid after a demotion.

## In production

- A gateway can verify identity centrally. Object-level checks must stay in the service that owns the data, because only it knows who owns invoice 7.
- Log denials. A burst of 403s from one account is someone exploring.
- Write tests for the negative cases: user A requesting user B's object must fail.

## Common mistakes

- Checking the role but not the object: "is an editor", but of *which* project?
- Protecting the page and forgetting the API behind it, or the export, or the background job.
- Reading the user ID from the request body instead of the session.
- Filtering forbidden rows in the frontend after the API has already sent them.

## Advantages and disadvantages

**Advantages**

- Keeping the two apart lets you change how people log in without touching permissions, and the reverse.
- Authentication can be handled centrally, while each service guards its own data.

**Disadvantages**

- Authorization is needed in hundreds of places, and one forgotten check is a breach.
- Scanners rarely find missing checks, because the requests look perfectly normal.

## When to use it, and when not

**Use it when**

- Authentication: whenever it matters who is calling.
- Authorization: on every operation that reads or changes something not meant for everyone.

**Avoid it when**

- Public, read-only content needs neither. Rate limit it instead.

## Interview questions

**Why is 401 called "Unauthorized"?** A historic misnomer. It means unauthenticated.

**What is the confused deputy problem?** A privileged service is tricked into using its own authority on behalf of someone who lacks it. Pass the end user's identity along and authorize against that.

## Exercises

1. List every endpoint in a project of yours that takes an ID. Which verify ownership?
2. Support staff need to view customer accounts. How do you allow it safely?

<details><summary>Answers</summary>

1. Open-ended. Nested routes such as `/accounts/1/invoices/7` often check the parent but not the child.
2. An explicit impersonation permission, time-limited, read-only by default, and audit-logged with both identities.
</details>

## Summary

Authentication answers "who are you?" and fails with 401. Authorization answers "may you do this to that object?" and fails with 403 or 404. Check authorization on every request, on the server, against current data, and refuse by default. Put ownership in the query so nobody can forget it.

## Quiz

1. Which status means "not authenticated"?
2. What is IDOR?
3. Where must authorization be enforced?
4. What does "deny by default" mean?
5. Are unguessable IDs enough protection?

<details><summary>Quiz answers</summary>

1. 401.
2. Reaching another user's object by changing an ID.
3. On the server.
4. Access is refused unless a rule allows it.
5. No. IDs leak, so check ownership.

</details>

## Runnable code

- [code/idor.ts](code/idor.ts): The most common API bug exploited and fixed, plus a server that refuses to start with an unprotected route

---

← [Module index](../) · [Password Hashing](../02-password-hashing/) →
