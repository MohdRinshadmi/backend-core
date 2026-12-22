# Caching Fundamentals — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Calculate

**1.** 500 per second, then 1,000. Five points less doubles the load.

**2.** 0.9 × 1 + 0.1 × 51 = 6 ms.

**3.** About 400 MB, plus overhead for keys and structure. Plan for 500 MB or more.

## B. Build

**4.** It answers roughly 40% of requests, because traffic is so uneven. Each further increase in size brings less.

**5.** No user or tenant in the key. The first caller's orders are shown to everyone.

**6.**

```ts
const cacheKey = (name: string, params: Record<string, string | number>) =>
  `v1:${name}:` + Object.keys(params).sort().map((k) => `${k}=${encodeURIComponent(params[k])}`).join("&");
```

**7.** Freeze it deeply when storing, or return `structuredClone(value)`. Freezing costs less on reads.

## C. Reason

**8.** A low hit rate adds a lookup to almost every request, or serialising large values takes longer than the query.

**9.** Yes, for a minute; only for display, and never for the payment decision; yes, for days; mostly no, as queries hardly repeat, but popular ones may be worth it.

**10.** Treat errors as misses, with a short timeout, limit concurrent database queries, and switch off less important features rather than everything.
