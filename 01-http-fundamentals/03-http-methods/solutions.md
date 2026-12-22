# HTTP Methods — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Choose the method

**1.** `POST /posts` → `201` with `Location: /posts/17`.

**2.** `PUT /users/me/settings`. The whole document is replaced, so repeating it is harmless.

**3.** `PATCH /files/9` with `{"name":"new.txt"}`.

**4.** `HEAD /videos/3`, then compare `ETag` or `Last-Modified`.

**5.** `POST /invoices/5/send`. It is an action with a side effect, and repeating it sends another email.

## B. Build it

**6.** A body. Handle it like GET but call `res.end()` with no argument. Node drops a body on HEAD for you, yet building it wastes work.

**7.** `res.writeHead(204, { Allow: "GET, PUT, PATCH, DELETE, OPTIONS" }).end()`.

**8.** PUT carries the full resource, so it can create one. PATCH only describes a change, and there is nothing to change.

**9.** Copy only allowed fields: `const { name, email } = body;`. Never spread the whole body into your record.

## C. Reason about it

**10.** PUT is safe to retry. POST might create a second order, so it needs an idempotency key (Topic 16).

**11.** No. Each call adds one. `PATCH {"views": 10}` would be.

**12.** URLs have practical length limits and appear in logs. You lose HTTP caching, bookmarkable links and automatic retries.
