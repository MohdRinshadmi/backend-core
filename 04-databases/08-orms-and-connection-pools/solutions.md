# ORMs, N+1 and Connection Pools — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Five run at a time, so ten rounds of 20 ms.

**2.** Each task holds one connection and waits for another that nobody will release. Without a timeout they would wait for ever.

**3.** 10 / 0.005 = 2,000.

## B. Build

**4.**

```ts
const als = new AsyncLocalStorage<{ n: number }>();
app.use((req, res, next) => als.run({ n: 0 }, () => {
  const s = als.getStore()!;
  res.on("finish", () => { if (s.n > 10) log.warn({ path: req.path, queries: s.n }); });
  next();
}));
// in the query wrapper: als.getStore()!.n++
```

**5.** One query with all user IDs, then group the posts by user in memory.

**6.** Store `createdAt` for each connection. On release, close it if it is too old instead of returning it. This helps after failovers and slow memory growth.

**7.** Request the endpoint with 2 items and with 20, and assert that both use the same number of queries.

## C. Reason

**8.** 200, every tag with every comment. Use two queries.

**9.** Old and new instances both hold full pools. Leave headroom or put PgBouncer in between.

**10.** Release the connection before the call. The same pool then serves about six times as many requests.
