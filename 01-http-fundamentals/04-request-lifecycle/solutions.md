# HTTP Request Lifecycle — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Measure

**1.** TCP, TLS and TTFB, because each needs at least one round trip. DNS depends on your resolver instead.

**2.** DNS, because your system cached the answer. TCP and TLS do not, since each curl process opens a new connection.

**3.** It reuses the connection, so DNS, TCP and TLS add almost nothing.

**4.** Between TLS and TTFB: 0.6 s, of which about 0.1 s is one round trip. The server takes around half a second.

## B. Build

**5.** Rejected requests no longer carry a request ID, so you cannot match a user's 401 to a log line.

**6.**

```ts
const timeout: Middleware = async (ctx, next) => {
  let t!: NodeJS.Timeout;
  const late = new Promise<never>((_, no) => { t = setTimeout(() => no(new Error("timeout")), 1000); });
  try { await Promise.race([next(), late]); } finally { clearTimeout(t); }
};
```
The error handler must map this error to 503. The handler keeps running unless you also cancel it with an `AbortSignal`.

**7.** `res.on("close", () => { if (!res.writableFinished) controller.abort(); })`, and pass `controller.signal` to your database and fetch calls.

**8.** If the body has already started, you cannot send a new status. Writing one throws a second error.

## C. Reason

**9.** The user gets a 504 at 30 s while the database keeps working for another 30. Retries pile more work on top. Make the inner timeout shorter.

**10.** No. The code is the same for both. The difference is round trips. Use a CDN, keep-alive, or a closer region.
