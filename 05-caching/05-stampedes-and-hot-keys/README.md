# Topic 05 — Stampedes, Hot Keys and Other Failures

> Caches fail in groups: one popular key expires and a thousand requests all rebuild it at once.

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

A bakery sells one famous cake. At 10:00 the last slice goes (**the key expires**), and 200 people ask the baker at once, "Could you bake one?"

- **No protection**: the baker starts 200 cakes. The oven catches fire.
- **Single flight**: one cake is baked. All 200 wait for it.
- **Stale-while-revalidate**: there is still yesterday's cake. Everyone gets a slice at once, while a fresh one is baking.
- **Jitter**: not all cakes run out at 10:00 exactly.
- **Penetration**: someone keeps asking for a cake that does not exist, and each time the baker goes and looks.

## Stampede

```
t=0     key "home" expires
t=0+    1,000 requests miss → 1,000 identical heavy queries → the database slows
        → queries take longer → more requests miss → collapse
```

Defences, which combine well:

| Technique | Idea |
|---|---|
| **Single flight** | Within a process, concurrent callers share one promise |
| Distributed lock | Across processes, one rebuilds while the rest wait or serve stale |
| **Stale-while-revalidate** | After a *soft* expiry, serve the old value and refresh in the background |
| Early refresh | Each reader may refresh shortly *before* expiry, with rising probability |
| TTL jitter | Spread expiry times |

Single flight plus stale-while-revalidate solves most cases. With 20 instances you get at most 20 rebuilds, not thousands.

## Related failures

- **Penetration**: requests for things that *do not exist* always miss. Cache the "not found" briefly, validate ID formats, or use a Bloom filter.
- **Avalanche**: many keys expire together, or the cache restarts empty. Use jitter, gradual warm-up, and limits on database concurrency.
- **Hot key**: one key receives a huge share and overloads one Redis node. Add a one-second in-process cache in front, or store copies `key:0` … `key:9` and read one at random.

## Bloom filters

A bit array plus several hash functions. It answers "**definitely not** present" or "**probably** present". Around 10 bits per item gives about 1% false positives. Asking it first avoids nearly all lookups for nonexistent items.

## In production

- **Cold start is an incident.** After a flush or failover, let traffic in gradually.
- Limit concurrent rebuilds in total, not only per key.
- Give every lock an expiry, in case the holder dies.
- Test it: flush the cache in staging under realistic load.

## Common mistakes

- Giving all entries the same TTL, so they expire together.
- Keeping a rejected promise in the single-flight map.
- A lock without an expiry: if its holder dies, nobody ever rebuilds the key.
- Caching "not found" for a long time, so a new record stays invisible.
- Never having tried what happens with an empty cache.

## Advantages and disadvantages

**Advantages**

- The database sees one request where there would have been thousands.
- With stale values, users notice nothing at all.

**Disadvantages**

- More states to think about: fresh, stale, refreshing, missing.
- Locks need an expiry and a plan for those waiting.

## When to use it, and when not

**Use it when**

- Any key that many requests share and that is slow to build.
- Systems that could not survive an empty cache.

**Avoid it when**

- Keys that only one user reads, where a plain TTL is enough.
- Serving old values where they do harm.

## Interview questions

**A celebrity posts and one key gets 500,000 reads per second. What do you do?** Local caches with a very short TTL, CDN if public, and replicated keys.

**Why is a lock alone not enough?** While the holder works, everyone else must do *something*. Waiting ties up connections, so serving a stale value is better.

## Exercises

1. Run the code and compare the number of loads for the three versions.
2. What happens in single flight when the load fails?

<details><summary>Answers</summary>

1. 100, then 1, then 1 in the background with no waiting.
2. All waiters receive the error. Remove the entry, or every later call fails too. The `finally` does this.
</details>

## Summary

When a popular key expires, all requests try to rebuild it together. Share one load per process with single flight, serve the old value while refreshing, and add jitter to TTLs. Cache "not found" answers against penetration, copy hot keys, and rehearse starting with an empty cache.

## Quiz

1. What is a cache stampede?
2. What is single flight?
3. What is cache penetration?
4. Can a Bloom filter wrongly say "not present"?
5. How do you help a single very hot key?

<details><summary>Quiz answers</summary>

1. Many requests rebuilding the same expired key at once.
2. Concurrent callers share one load.
3. Requests for things that do not exist, which always miss.
4. No. It can only wrongly say "perhaps present".
5. With a short in-process cache, or several copies.

</details>

## Runnable code

- [code/stampede.ts](code/stampede.ts): A stampede of 100 callers, then single flight, then stale-while-revalidate, plus a Bloom filter

---

← [Cache Invalidation](../04-invalidation/) · [Eviction Policies](../06-eviction-policies/) →
