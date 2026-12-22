# HTTP Status Codes — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Choose the code

**1.** `409 Conflict`. If revealing that an account exists is a privacy concern, reply with a neutral success and send an email.

**2.** `400 Bad Request`.

**3.** `422`, or `400` if your API uses that for all validation errors.

**4.** `202 Accepted` with a URL to check progress.

**5.** `403 Forbidden`.

**6.** `503 Service Unavailable`. It is temporary, so clients may retry.

## B. Build

**7.** One. 400 is not retryable, since the same request would fail again.

**8.**

```ts
const v = res.headers.get("retry-after")!;
const ms = /^\d+$/.test(v) ? Number(v) * 1000 : Math.max(0, Date.parse(v) - Date.now());
```

**9.** A 500 with a generic message and the request ID. The real error goes to the log only.

**10.** `res.writeHead(308, { Location: "/new" }).end()`.

## C. Reason

**11.** Error-rate alerts, client libraries that check `res.ok`, and caches, which may now store the error.

**12.** Probably not. You may have tightened validation or renamed a field and broken an existing client.
