# Topic 06 — Eviction Policies

> Memory is limited. When the cache is full, the eviction policy decides what to forget.

Expiry and eviction differ. **Expiry** removes an entry because it is too old. **Eviction** removes a valid entry to make room.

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

A **small wardrobe**. You buy a new coat, and something must go.

- **FIFO**: the piece you bought first, even if you wear it every day.
- **LRU**: what you have not worn for longest. Sensible, until you try on thirty costumes for a party, and push out all your everyday clothes (**a scan**).
- **LFU**: what you wear least often. But the ski jacket you wore daily two winters ago stays for ever, unless old counts fade.
- **Expiry** is something else: that is throwing out food past its date, however much room there is.

## The policies

| Policy | Evicts | Weakness |
|---|---|---|
| FIFO | The oldest inserted | Ignores popularity |
| **LRU** | The least recently used | One large scan flushes everything useful |
| **LFU** | The least often used | Old favourites linger, so counters must decay |
| Random | Anything | Surprisingly acceptable, very cheap |
| W-TinyLFU | Mixes recency and frequency | More complex; used by Caffeine |

## Implementing LRU

The classic interview answer is a hash map plus a doubly linked list: O(1) lookup, and O(1) move-to-front. JavaScript's `Map` keeps insertion order, so delete and re-insert does the same thing.

Redis does not keep an exact LRU list, which would cost memory. It samples a few keys and evicts the best candidate among them.

## Redis settings

| Setting | Meaning |
|---|---|
| `noeviction` | Writes fail when full. For queues and data you need |
| `allkeys-lru` | A pure cache |
| `allkeys-lfu` | A pure cache with stable favourites |
| `volatile-ttl` | Only keys with a TTL, soonest first |

`volatile-*` behaves like `noeviction` when no key has a TTL, which surprises people.

## In production

- **A rising eviction rate with a falling hit rate** means the cache is too small for the working set.
- Limit in-process caches by **bytes**, not only count. One entry can be 50 MB. An unlimited `Map` is a memory leak with good intentions.
- Node's garbage collector must walk large heaps. Move big caches to Redis.

## Common mistakes

- An in-process `Map` used as a cache with no limit.
- Leaving `maxmemory` unset in Redis.
- `allkeys-lru` on an instance that also holds queues or sessions.
- Answering every falling hit rate with more memory, without looking at evictions first.

## Advantages and disadvantages

**Advantages**

- Memory stays within limits, with no manual cleaning.
- A fitting policy raises the hit rate with no extra memory.

**Disadvantages**

- Every policy has a workload it handles badly.
- More exact policies cost memory and time themselves.

## When to use it, and when not

**Use it when**

- Every cache needs a limit and a policy. LRU is a good start.
- LFU or a mixture, when some items stay popular and scans occur.

**Avoid it when**

- `allkeys-*` for queues, locks or sessions that must not vanish. There, use `noeviction`.
- An unlimited `Map` as a cache, anywhere.

## Interview questions

**When does LRU do badly?** With a nightly job that reads every row once, replacing the hot set with items that will never be read again. LFU or a segmented LRU resists this.

**Implement an LRU with TTL.** See the code.

## Exercises

1. Implement LRU with your own doubly linked list, not `Map` ordering.
2. Add a byte limit to the class.

<details><summary>Answers</summary>

1. Use head and tail sentinel nodes to avoid null checks.
2. Keep a running `size`; on `set`, evict while `size > max`. Refuse a single item larger than the whole limit.
</details>

## Summary

Eviction makes room by removing valid entries. Expiry removes old ones. LRU is simple and good, but one large scan empties it. LFU keeps favourites, and must let old counts fade. Set a memory limit, choose the policy by purpose, and watch evictions together with the hit rate.

## Quiz

1. What is the difference between expiry and eviction?
2. What ruins an LRU cache?
3. Which two structures make up a classic O(1) LRU?
4. Why does Redis not use exact LRU?
5. Which policy suits a job queue in Redis?

<details><summary>Quiz answers</summary>

1. Expiry removes old entries. Eviction removes valid ones to make room.
2. A scan over many items that are read only once.
3. A hash map and a doubly linked list.
4. It would cost memory, so it samples a few keys.
5. `noeviction`.

</details>

## Runnable code

- [code/lru.ts](code/lru.ts): LRU against LFU on uneven traffic, before and after a scan

---

← [Stampedes, Hot Keys and Other Failures](../05-stampedes-and-hot-keys/) · [CDNs](../07-cdn/) →
