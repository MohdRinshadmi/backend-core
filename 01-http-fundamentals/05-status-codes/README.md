# Topic 05 — HTTP Status Codes

> Three digits that tell machines what happened: whether to retry, cache, redirect, or page someone.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 12 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

Status codes are what a **post office clerk** tells you about your parcel:

- **1xx** "Hold on, I'm checking."
- **2xx** "Delivered."
- **3xx** "They moved. Here is the new address." Or: "You already have this one."
- **4xx** "You filled in the form wrongly." Sending the same form again will not help.
- **5xx** "Our van broke down." Your form was fine. Try again later.

The first digit tells you whose problem it is.

## The families

| Family | Meaning | Who should act |
|---|---|---|
| 1xx | Interim, keep going | Nobody |
| 2xx | It worked | Nobody |
| 3xx | Look elsewhere, or use your copy | Client follows |
| 4xx | The request is wrong | Client changes the request |
| 5xx | The server failed on a valid request | Server team; client may retry |

A client that meets an unknown code must treat it as the `x00` of its family.

## The ones you will use

| Code | Use it when |
|---|---|
| 200 OK | Success with a body |
| 201 Created | Something was created; include `Location` |
| 202 Accepted | Queued, not finished; link to a status URL |
| 204 No Content | Success with nothing to say; body must be empty |
| 206 Partial Content | Answer to a `Range` request |
| 301 / 308 | Moved permanently; 308 keeps the method and body |
| 302 / 307 | Temporary; 307 keeps the method and body |
| 303 See Other | After a POST, go GET this page |
| 304 Not Modified | Your cached copy is still right (Topic 15) |
| 400 Bad Request | Cannot parse it |
| 401 Unauthorized | Not authenticated; include `WWW-Authenticate` |
| 403 Forbidden | Authenticated, not allowed |
| 404 Not Found | Does not exist, or you will not admit that it does |
| 405 / 406 / 415 | Wrong method / cannot produce that type / cannot read that type |
| 409 Conflict | Clashes with current state, such as a duplicate |
| 412 Precondition Failed | `If-Match` did not match (Topic 15) |
| 413 Content Too Large | Body over your limit |
| 422 Unprocessable Content | Parsed, but fails validation |
| 429 Too Many Requests | Rate limited; include `Retry-After` |
| 500 | Unexpected bug |
| 502 / 503 / 504 | Bad upstream reply / unavailable / upstream timeout |

## Decision flow

```
Can I parse it?            no → 400
Do I know who they are?    no → 401
Are they allowed?          no → 403 (or 404 to hide it)
Does it exist?             no → 404
Is the content valid?      no → 422
Does it fit current state? no → 409
Did I crash?              yes → 500
Otherwise                     → 200 / 201 / 202 / 204
```

## Code

```ts
class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public headers: Record<string, string> = {}) {
    super(message);
  }
}
const notFound = (what: string) => new HttpError(404, "not_found", `${what} not found`);
const rateLimited = (s: number) => new HttpError(429, "rate_limited", "Slow down", { "Retry-After": String(s) });

// One place turns errors into responses
function toResponse(e: unknown) {
  if (e instanceof HttpError)
    return { status: e.status, headers: e.headers, body: { error: { code: e.code, message: e.message } } };
  return { status: 500, headers: {}, body: { error: { code: "internal", message: "Something went wrong" } } };
}
```

## In production

- **Monitoring counts status codes.** Errors returned as `200 {"error":...}` are invisible to dashboards, load balancers and retry logic.
- **What to retry:** 429, 502, 503 and 504 with backoff, and only for idempotent requests. Do not retry other 4xx: the same request gets the same answer.
- **404 over 403** when the existence of something is itself private. GitHub does this for private repositories.
- A spike in 4xx after a release often means you broke a client, even though "it's their error".

## Common mistakes

- `500` for invalid input. That pages your team for a user's typo.
- `401` when you mean `403`. Clients will log the user in again, pointlessly, in a loop.
- `301` for a temporary move. Browsers may cache it for a very long time.

## Advantages and disadvantages

**Advantages**

- A program knows what to do from three digits, without reading the body.
- Load balancers, caches, monitors and clients all act on them automatically.

**Disadvantages**

- They are coarse. 422 does not say which field was wrong, so you need a body as well.
- People interpret some codes differently (400 or 422, 401 or 403).

## When to use it, and when not

**Use it when**

- Always return the most specific common code, plus a structured error body.

**Avoid it when**

- Do not invent numbers. Put business details in the body's `code` field.
- GraphQL and gRPC carry errors in their own way (Module 03).

## Interview questions

**Why do 307 and 308 exist?** Browsers historically turned a redirected POST into a GET on 301 and 302. 307 and 308 forbid that.

**400 or 422?** 400 for a malformed request, 422 for a well-formed one with unacceptable values. Many APIs use 400 for both. Consistency matters more than the choice.

## Exercises

Choose the code: (a) sign-up with an email already used; (b) JSON with a trailing comma; (c) report that takes 5 minutes; (d) database is down; (e) deleting something already deleted.

<details><summary>Answers</summary>

(a) 409; (b) 400; (c) 202 with a status URL; (d) 503; (e) 204 or 404, documented and consistent.
</details>

## Summary

The first digit carries most of the meaning: 2xx worked, 3xx go elsewhere or use your copy, 4xx the client must change something, 5xx the server failed. Correct codes make retries, alerts and caches work without extra code. Never hide an error inside a 200.

## Quiz

1. Which family means the server failed?
2. Which code says "I do not know who you are"?
3. Which header belongs with 429?
4. Can a 204 have a body?
5. Which redirect keeps the method and is permanent?

<details><summary>Quiz answers</summary>

1. 5xx.
2. 401.
3. `Retry-After`.
4. No.
5. 308.

</details>

## Runnable code

- [code/retry.ts](code/retry.ts): Maps errors to status codes in one place, and a client that retries only the codes worth retrying

---

← [HTTP Request Lifecycle](../04-request-lifecycle/) · [Request Headers](../06-request-headers/) →
