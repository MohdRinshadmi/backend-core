# Topic 03 — Redis

> Redis is an in-memory data-structure server. Treating it as only a string cache misses most of its value.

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

Redis is a **very quick shop assistant at a single counter**.

There is only one assistant, so nobody can interfere with an order: each is finished before the next begins (**atomic**). They are so fast that the queue is hardly noticeable.

But if one customer asks, "Please read me the whole stock list" (`KEYS *`), everybody else waits.

And the counter is more than a shelf. It has a tally counter, a numbered queue, a ranking board and a diary. If you use it only to store boxes, you miss the best part.

## Why it is fast

- Data is in memory.
- Commands run on **one thread**, so there are no locks and every command is **atomic**.
- It handles many connections with an event loop, like Node.

The single thread is also the main risk: one slow command blocks every client. `KEYS *` on a large database is an outage. Use `SCAN`.

## Structures and what they are for

| Type | Commands | Use |
|---|---|---|
| String | `SET k v EX 60 NX`, `INCR` | Cache, counters, locks |
| Hash | `HSET user:1 name Ada` | Objects with partial updates |
| List | `LPUSH`, `BRPOP` | Simple queues |
| Set | `SADD`, `SISMEMBER`, `SINTER` | Tags, unique visitors |
| Sorted set | `ZADD`, `ZRANGE … REV` | Leaderboards, rate limits, delayed jobs |
| Stream | `XADD`, `XREADGROUP`, `XACK` | Durable event log with consumer groups |
| HyperLogLog | `PFADD`, `PFCOUNT` | Approximate unique counts in 12 KB |
| Pub/Sub | `PUBLISH` | Live broadcast; not stored |

```
ZADD board 4200 ada            ZINCRBY board 50 ada
ZRANGE board 0 9 REV WITHSCORES      top ten
ZREVRANK board ada                   ada's position
```

## Atomic operations

Read then write from the client is a race. Use a single command, or a Lua script, which runs without interruption:

```lua
-- Fixed-window rate limit: increment, and set the expiry only on the first hit
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return n
```

`MULTI`/`EXEC` groups commands but does not roll back if one fails.

**Pipelining** sends many commands without waiting for each reply. 1,000 commands at 0.5 ms each take half a second one at a time, and a few milliseconds pipelined.

## Persistence and availability

| | Loses on crash | Notes |
|---|---|---|
| RDB snapshot | Minutes | Compact, quick restart |
| AOF, `everysec` | About one second | Larger |
| Both | About one second | Sensible if the data matters |

Replication is asynchronous, so failover can lose acknowledged writes. **Sentinel** provides failover. **Cluster** splits keys over 16,384 slots, and multi-key commands require all keys in one slot: use hash tags, `{user:42}:cart`.

## In production

- **Set `maxmemory` and an eviction policy.** Without them, Redis grows until the operating system kills it. Use `allkeys-lru` or `allkeys-lfu` for a cache, and `noeviction` for queues. Do not mix both uses in one instance.
- Avoid **big keys**, because deleting a 10-million-item set blocks; use `UNLINK`. Watch for **hot keys** that overload one shard.
- Never expose it to the internet. Enable ACLs and TLS.
- Valkey is an open-source fork that is compatible for these features.

## Common mistakes

- Storing the only copy of important data with default settings.
- `SET` on an existing key without `KEEPTTL`. It removes the expiry.

## Advantages and disadvantages

**Advantages**

- Very fast, with rich data structures and atomic commands.
- One tool for caching, counters, rate limits, locks, queues and rankings.

**Disadvantages**

- Data must fit in memory.
- One slow command holds up everybody.
- With default settings, the latest writes can be lost in a crash.

## When to use it, and when not

**Use it when**

- Shared state between instances: sessions, rate limits, caches, leaderboards.
- Short-lived data that expires by itself.

**Avoid it when**

- As the only home of important data without persistence, replicas and backups.
- Large values or complex queries.

## Interview questions

**Why is Redis single-threaded and still fast?** The work per command is tiny and memory-bound, and the network is the bottleneck. Newer versions use extra threads for I/O, while commands still run on one.

**Pub/Sub or Streams?** Pub/Sub forgets. Streams store, replay and acknowledge.

## Exercises

1. Build a "recently viewed" list: last 10 products, unique, newest first.
2. Implement a sliding-window rate limiter with a sorted set.

<details><summary>Answers</summary>

1. `ZADD recent:42 <now> <product>`, then `ZREMRANGEBYRANK recent:42 0 -11`.
2. In Lua: remove scores older than the window, `ZCARD`, and if under the limit `ZADD` with a unique member. See Module 07 for the algorithms.
</details>

## Summary

Redis keeps data structures in memory and runs commands one after another, so each is atomic. Choose the structure that fits the question, replace read-then-write with one command or a Lua script, and pipeline to save round trips. Set `maxmemory` and an eviction policy, avoid `KEYS`, and know what a crash may lose.

## Quiz

1. Why is each Redis command atomic?
2. Which structure suits a leaderboard?
3. What should you use instead of `KEYS`?
4. What does `SET` without `KEEPTTL` do to an existing expiry?
5. Pub/Sub or Streams if no message may be missed?

<details><summary>Quiz answers</summary>

1. Commands run one at a time on a single thread.
2. A sorted set.
3. `SCAN`.
4. It removes it.
5. Streams.

</details>

## Runnable code

- [code/mini-redis.ts](code/mini-redis.ts): A tiny Redis server and client over TCP: the real protocol, expiry, atomic counters, locks, a leaderboard and pipelining

---

← [Caching Strategies](../02-caching-strategies/) · [Cache Invalidation](../04-invalidation/) →
