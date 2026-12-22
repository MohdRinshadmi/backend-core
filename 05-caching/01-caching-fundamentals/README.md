# Topic 01 — Caching Fundamentals

> A cache is a smaller, faster store holding copies of data that is expensive to fetch or compute.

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

A **cook's worktop**. Salt, oil and knives lie within reach (memory). Other things are in the kitchen cupboard (Redis). The rest is in the cellar (the database).

You do not put everything on the worktop. It is small, and you would find nothing. You keep there what you use all the time.

Two dangers come with it. The milk on the worktop may have gone off (**stale data**). And if you have got used to the worktop and somebody clears it, you run to the cellar for every pinch of salt (**cold cache**), and the cellar stairs are narrow.

## Why it works

Access is uneven. A small share of items gets most of the traffic, and something read now is likely to be read again soon.

Approximate latencies, for scale:

| Operation | Time |
|---|---|
| Process memory | 100 ns |
| Redis, same data centre | 0.5 ms |
| Indexed database read | 1–5 ms |
| Complex query | 50–5,000 ms |
| Cross-continent round trip | 150 ms |

## The layers

```
Browser → CDN → reverse proxy → app memory → Redis → database's own cache → disk
 closer to the user: faster, harder to invalidate ─────► closer to the data: the reverse
```

## Does it help? Do the arithmetic

```
average = hit_rate × cache_time + (1 − hit_rate) × (cache_time + source_time)

cache 1 ms, database 50 ms:
  50% hits → 26 ms      90% → 6 ms      99% → 1.5 ms
```

From 90% to 99% looks small, but **misses fall from 10% to 1%, so database load falls tenfold**. The reverse is the danger: if the rate slips from 99% to 90%, the database receives ten times the traffic. A cache that began as an optimisation has become a requirement.

## Should you cache this?

**Yes** if it is read far more than written, expensive to produce, and tolerates slight staleness.
**No** if it is unique per request, must be exact, or is slow only because an index is missing.

## Designing keys

```
v3:user:42:profile
│   │   │    └ view
│   │   └ id
│   └ entity
└ format version: raise it when the shape changes and old entries are simply ignored
```

**Include everything that changes the result**: tenant, locale, permissions, currency. A missing tenant ID in a cache key is a data breach.

## In production

- Record hits, misses, errors and load time **for each kind of key**. One overall hit rate hides the key type that never hits.
- Set short timeouts on the cache. A slow cache is worse than none.
- Size the database for the moment when the cache is empty, or limit how many queries may run at once.
- Compress or trim large values. A 2 MB entry read 1,000 times per second is 2 GB per second of network traffic.

## Common mistakes

- Caching errors or empty results with a long TTL.
- No TTL at all. It is your safety net when invalidation has a bug.
- Not measuring the hit rate, so nobody knows whether it helps.
- Mutating an object returned from an in-process cache, which changes it for everyone.

## Advantages and disadvantages

**Advantages**

- Answers many times faster, and takes load off the database.
- Absorbs traffic peaks, and lowers cost.

**Disadvantages**

- Data may be out of date.
- One more system that can fail, and bugs that are hard to reproduce.
- Hides slow queries until the cache is empty.

## When to use it, and when not

**Use it when**

- Data is read often, changes rarely, and is expensive to produce.
- Being slightly out of date does no harm.

**Avoid it when**

- A query is slow because an index is missing. Fix that first.
- Each request is unique, or the answer must be exact, as with a balance at payment.

## Interview questions

**What do you measure?** Hit rate, latency of hits and misses, evictions, memory, and load on the source.

**What if the cache disappears?** Can the database take the full load? If not, you need request limits, warm-up and graceful degradation. Test it.

## Exercises

1. Hit rate 95%, 10,000 requests per second. Database load? And at 90%?
2. Find the bug: `cache.get("orders:" + status)`.

<details><summary>Answers</summary>

1. 500 per second; 1,000 per second, double.
2. No user or tenant in the key, so everyone shares the first caller's orders.
</details>

## Summary

A cache keeps copies of expensive answers close by. It works because a few items get most of the traffic. The miss rate decides the load on the source, so going from 99% to 90% hits means ten times the load. Put everything that changes the answer into the key, always set a TTL, and know what happens when the cache is empty.

## Quiz

1. Why does caching work?
2. The hit rate falls from 99% to 90%. What happens to the database?
3. What must be in a cache key?
4. Why set a TTL even with good invalidation?
5. What should you try before caching a slow query?

<details><summary>Quiz answers</summary>

1. A small share of items receives most requests.
2. It receives ten times as many requests.
3. Everything that changes the result, such as tenant, language and permissions.
4. It limits the damage when invalidation has a bug.
5. Fixing it, usually with an index.

</details>

## Runnable code

- [code/hit-rate.ts](code/hit-rate.ts): Hit rate against cache size on realistic traffic, and two classic bugs: an incomplete key and a changed object

---

← [Module index](../) · [Caching Strategies](../02-caching-strategies/) →
