# Topic 02 — Errors and Validation

> Validate everything at the edge, and report problems in one consistent shape that a program can act on.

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

**Airport check-in** before a flight. The desk checks everything at once: passport, visa, bag weight. If three things are wrong, a good agent tells you all three together, clearly: "visa missing; bag 4 kg too heavy; name spelled differently". A bad agent says "Error", or mentions one problem each time you queue again.

After check-in, nobody on the plane asks for your visa. The check happened once, at the edge, and inside everyone can rely on it.

## One error format

RFC 9457 defines `application/problem+json`:

```json
{
  "type": "https://api.example.com/errors/validation",
  "title": "Validation failed",
  "status": 422,
  "detail": "2 fields are invalid",
  "instance": "/orders",
  "request_id": "req_81f",
  "errors": [
    { "path": "items[0].qty", "code": "too_small", "message": "must be at least 1" },
    { "path": "email", "code": "invalid_format", "message": "must be an email address" }
  ]
}
```

- A stable **`code`** for programs, a **`message`** for people. Clients must never need to parse the message.
- Report **all** validation errors together, not one per round trip.
- Always include a request ID, so a support ticket leads to a log line.

## Parse, don't validate

Turn untrusted input into a typed value once, at the edge. Code inside can then rely on the type:

```
unknown ──► schema.parse() ──► CreateOrder ──► business logic never re-checks
```

The kinds of check, in order:

| Kind | Example | Where |
|---|---|---|
| Syntax | Is it JSON? Is `qty` an integer? | Edge schema |
| Limits | `qty` ≤ 1000, name ≤ 200 characters, ≤ 100 items | Edge schema |
| Business | Is this product on sale? | Domain logic |
| Integrity | Email is unique | Database constraint |

The last must be a constraint. "Check, then insert" has a race between the two steps.

## Allow-list fields

```ts
await db.users.update(id, req.body);                         // {"is_admin": true} works. Mass assignment.
const { name, email } = UpdateUser.parse(req.body);          // only what you intended
```

## In production

- Use a schema library such as Zod or TypeBox, and generate TypeScript types and OpenAPI from that one definition.
- **Limits are a security feature.** Cap body size, array length, string length, nesting depth, and time spent in regular expressions.
- Log the full internal error. Return a generic message. Stack traces, SQL and hostnames help attackers.
- Validate responses from third parties too. Their changes become your bugs.

## Common mistakes

- `200 OK` with `{"success": false}`.
- Coercing silently, so `"abc"` becomes `NaN` and then `NULL`.
- Rejecting valid names, emails and phone numbers with clever regular expressions. Check loosely, then verify by sending a message.

## Advantages and disadvantages

**Advantages**

- Bad data is stopped before it reaches logic or storage.
- Clients can fix every problem in one attempt and react to codes.
- Types inside the application can be trusted.

**Disadvantages**

- Rules written twice (frontend and backend) drift apart unless shared.
- Too strict a check rejects real people's names, emails and addresses.

## When to use it, and when not

**Use it when**

- Always, on every input from outside: bodies, queries, headers, files, webhooks, and other services' responses.

**Avoid it when**

- Do not repeat checks in every inner function. Validate once and pass typed values.
- Do not try to check uniqueness in code only. The database must do it.

## Interview questions

**Should unknown fields be rejected or ignored?** For requests, rejecting catches typos, while ignoring is more tolerant. For responses, clients should ignore unknown fields so the server can add new ones.

**Where does validation belong?** Shape at the edge, meaning in the domain, uniqueness in the database.

## Exercises

1. Run the code, then add an `enum` validator.
2. Map a Postgres unique violation (code `23505`) to a useful response.

<details><summary>Answers</summary>

1. `(...values) => (v, path) => values.includes(v) ? v : fail(...)`
2. 409 with `code: "email_taken"`, unless revealing that an account exists is a privacy problem for you.
</details>

## Summary

Parse untrusted input into typed values at the edge, report every problem at once in one consistent format, and give each error a stable code. Set limits on everything. Leave uniqueness to database constraints. Log details internally and tell clients only what they need.

## Quiz

1. What should client programs read, the code or the message?
2. Which content type is the standard for API errors?
3. Where must uniqueness be enforced?
4. What is mass assignment?
5. Why include a request ID in errors?

<details><summary>Quiz answers</summary>

1. The code. Messages may change.
2. `application/problem+json`.
3. In the database, with a unique constraint.
4. Saving every field the client sends, including ones it should not control.
5. To connect a user's report with your logs.

</details>

## Runnable code

- [code/schema.ts](code/schema.ts): A small Zod-like validator with inferred types, limits, unknown-field checks and problem+json output

---

← [REST](../01-rest/) · [Pagination, Filtering and Sorting](../03-pagination-and-filtering/) →
