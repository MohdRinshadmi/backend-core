# Topic 05 — API Tests

> Test the service the way its clients use it: real HTTP requests, real status codes, headers and bodies. This is where auth, validation, error handling and access rules are checked.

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
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A mystery shopper.**

The shop's managers check the stock and the tills from the inside. A mystery shopper walks in through the front door like any customer: tries to buy something, asks for a refund without a receipt, tries the staff-only door. They find what customers find, without knowing how the shop works inside.

## The problem

Most backend bugs that users report are at the API's edge:

- An endpoint returns another user's data.
- Malformed input crashes with a 500 instead of a 400.
- An error leaks a stack trace with internal hostnames.
- A response includes a field it should not (a password hash).
- Two identical requests at once create two orders.

Unit tests of the handler logic do not see any of this. The routing, middleware, serialization and HTTP details are where it happens.

## API tests over real HTTP

Start the real app on a free port (port 0) and send real requests:

```ts
const server = createApp(testConfig);
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

test("another user's order is 404", async () => {
  const order = await (await post("/orders", { item: "lamp", qty: 1 }, annToken)).json();
  const res = await fetch(`${base}/orders/${order.id}`, { headers: { authorization: `Bearer ${bobToken}` } });
  assert.equal(res.status, 404);
});
```

From the script, nine API tests against a first version of an order API and a fixed one:

| Test | First version | Fixed |
|---|---|---|
| 401 without a token | pass | pass |
| 400 with field errors for a bad body | pass | pass |
| 400, not 500, for malformed JSON | **FAIL** | pass |
| 201 with a `Location` header | **FAIL** | pass |
| JSON content type on every response | pass | pass |
| Another user's order is 404 | **FAIL** | pass |
| `/me` matches its schema: no extra fields | **FAIL**: `passwordHash` leaked | pass |
| 500 hides internal details | **FAIL**: `ECONNREFUSED 10.0.3.7`, file paths | pass |
| Same `Idempotency-Key` twice at once: one order | **FAIL**: two orders | pass |

Six bugs, all visible only from the outside. Three tests passed on both versions. That is fine: they guard against future regressions.

And they are fast: 500 requests through the real HTTP stack took about 1–2 ms each. There is little reason to skip HTTP for speed.

## What to test for each endpoint

| Area | Cases |
|---|---|
| **Auth** | No token → 401. Wrong user → 403 or 404. Expired token → 401 |
| **Access control** | User A cannot read, change or delete user B's things (Module 08 Topic 08) |
| **Validation** | Missing, wrong type, too long, negative, malformed JSON → 400 with field errors |
| **Success** | Status (200, 201, 204), headers (`Location`, `Content-Type`, caching), body shape |
| **Response shape** | Matches the documented schema exactly. No extra fields |
| **Errors** | 404, 409 conflict, 422, 500 without internals. One consistent error format (Module 03 Topic 02) |
| **Concurrency** | Idempotency keys, double submits, optimistic locking (409 on a stale version) |
| **Limits** | Pagination bounds, rate limits (429 with `Retry-After`), body size limits (413) |

## Checking response schemas

Compare every response with the OpenAPI schema (Module 03 Topic 05), with `additionalProperties: false`. Then a leaked field fails a test instead of reaching a client:

```ts
import Ajv from "ajv";
const validate = new Ajv().compile(openapi.components.schemas.Me);
assert.ok(validate(await res.json()), JSON.stringify(validate.errors));
```

Some teams run this check on every response in every API test automatically, through a wrapper around `fetch`.

## Dependencies of the API

An API test runs the real app, with:

- **A real database**, isolated per test (Topic 04).
- **Third-party APIs** (payments, email) replaced by a local stub server or a fake adapter (Topic 03). Libraries such as MSW or nock intercept outgoing HTTP.
- **Time and IDs** controlled where responses depend on them.

## In-process alternatives

Libraries like **supertest** (Express) or Fastify's `app.inject()` send requests to the app without opening a socket. They are a little faster and need no port. Real HTTP on localhost tests a bit more (the real server, keep-alive, headers as sent on the wire). Both are fine. What matters is going through routing, middleware and serialization.

## In production

- Every endpoint has API tests for auth, access control, validation, success and errors.
- Responses are checked against the OpenAPI schema.
- The same API tests can run as smoke tests against staging or production after deploy, with a dedicated test account.
- Concurrency tests send real parallel requests.

## Common mistakes

- Only happy-path tests: no 401, 403, 404 or 400 cases.
- Never testing that user A cannot see user B's data.
- Checking only the status code, not the body and headers.
- Tests that depend on a fixed port, so they cannot run in parallel.
- Calling real third-party APIs from tests.
- Generic 500s and stack traces nobody tested for.

## Advantages and disadvantages

**Advantages**

- They test what clients see, including middleware, serialization and HTTP details.
- They find the most dangerous bugs: access control, data leaks, crashes on bad input.
- They survive internal refactors: only the API contract matters.

**Disadvantages**

- Slower than unit tests (still milliseconds).
- A failure points at an endpoint, not a line.
- They need a database and stubbed external services.

## When to use it, and when not

**Use it when**

- Any HTTP, gRPC or GraphQL endpoint: at least one test per endpoint and per error class.

**Avoid it when**

- Testing every combination of a business rule: do that in unit tests, and keep one or two API tests for the wiring.

## Interview questions

**What would you test for a `GET /orders/:id` endpoint?** No token gives 401. Another user's order gives 404 (or 403). A missing order gives 404. The owner gets 200 with exactly the documented fields and a JSON content type. A malformed ID gives 400 or 404, never 500.

**How do you test idempotency of a POST endpoint?** Send two requests with the same idempotency key, both one after the other and at the same time, and check that only one resource exists and both responses are the same.

## Exercises

1. Why does the first version create two orders for one idempotency key?
2. What is wrong with returning `{ error, stack }` from a 500?

<details><summary>Answers</summary>

1. It checks whether the key exists, then inserts after a 20 ms wait. Both requests pass the check before either one stores the key. The fix stores the key, with a promise for the result, before the slow insert.
2. It leaks internal hostnames, file paths and library versions that help attackers. Log the details with a request ID, and return a generic message.
</details>

## Summary

API tests send real requests to the running app and check status codes, headers and bodies. In the script, nine tests found six bugs in a first version: malformed JSON crashed with a 500, a missing `Location` header, another user's order was readable, a password hash leaked, a 500 leaked internals, and two parallel requests with one idempotency key created two orders. Over real HTTP they took about 1–2 ms per request. For each endpoint, test auth, access control, validation, success, the exact response schema, errors and concurrency.

## Quiz

1. Why listen on port 0 in tests?
2. Name five things to test for each endpoint.
3. How do you catch a leaked field in a response?
4. What should a 500 response contain?
5. How do you test that two concurrent requests do not create duplicates?

<details><summary>Quiz answers</summary>

1. The system picks a free port, so test files can run in parallel without clashes.
2. Auth, access control, validation, success responses, response schema, errors, concurrency, limits.
3. Validate the body against the documented schema, with no extra properties allowed.
4. A generic message and a request ID, never stack traces or internal details.
5. Send them truly in parallel (`Promise.all`) and check that only one resource exists.

</details>

## Runnable code

- [code/api.ts](code/api.ts): Nine API tests over real HTTP against a first and a fixed version of an order API (malformed JSON, Location header, access control, leaked fields, leaked internals, idempotency race), and the time per request

---

← [Integration Tests](../04-integration-tests/) · [Contract Tests](../06-contract-tests/) →
