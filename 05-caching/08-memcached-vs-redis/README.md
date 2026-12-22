# Topic 08 — Memcached vs Redis

> Memcached does one thing: store blobs in memory, using all your cores. Redis does many things, mostly on one core.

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

**Memcached is a row of lockers** at a station: numbered, all alike, quick, with many doors open at the same time. You can put a bag in and take it out. If the station closes, everything is thrown away.

**Redis is a Swiss army knife**: a blade, but also a screwdriver, scissors and a bottle opener. One person uses it at a time, very quickly. It can also be told to remember things overnight.

If you need only lockers, and thousands of them, take lockers. If you are not sure what you will need, take the knife.

## Compared

| | Memcached | Redis |
|---|---|---|
| Values | Opaque bytes, 1 MB by default | Strings, hashes, lists, sets, sorted sets, streams |
| Threads | Many | Commands on one |
| Persistence | None | Snapshots and log |
| Replication, failover | Not built in | Built in |
| Scaling | Client picks the server by hash | Cluster mode |
| Atomic operations | Increment, compare-and-swap | Hundreds, plus Lua |
| Memory | Slabs: predictable, some waste | Flexible, can fragment |

**Slab allocation:** Memcached divides memory into classes of fixed-size chunks. A 100-byte item goes into, say, a 120-byte chunk. It avoids fragmentation and wastes a little. If your typical value size changes, memory can be stuck in the wrong class.

## Which one?

**Redis by default.** You will soon want expiry on a counter, a lock, a leaderboard or a queue, and one system is easier to run than two.

**Memcached** when you need a very large, simple cache with high throughput per machine and do not care if it empties.

**Neither**, when one server's memory is enough. An in-process LRU is a thousand times faster than a network call. Postgres `UNLOGGED` tables are also a reasonable cache for small systems.

## Client-side sharding

Memcached servers do not know about one another. The client hashes the key to choose a server. With `hash % N`, losing one server remaps nearly every key, which is an avalanche. **Consistent hashing** moves only that server's share (Module 07, Topic 07).

Facebook's 2013 paper *Scaling Memcache at Facebook* is worth reading. It describes **leases**, which solve both the stale-write race and stampedes: on a miss, the server gives one client a token permitting it to fill the key, and a delete in the meantime cancels the token.

## In production

- Use a managed service unless you have good reasons. Failover and updates are the hard part, not the commands.
- Plan for the loss of one node: can the rest, and the database, carry the load?
- Use consistent hashing in every client, with the same settings in every language.
- Keep caches and durable data on separate instances, with different policies.

## Common mistakes

- Running both, when one would do.
- Choosing by benchmark figures that have nothing to do with your load.
- Expecting Memcached to keep data after a restart.
- Adding a server to a `hash % N` cluster at peak time.
- Putting either of them on a public address without authentication.

## Advantages and disadvantages

**Advantages**

- **Memcached**: simple, predictable memory, uses all cores of a machine.
- **Redis**: structures, persistence, replication, scripts, streams.

**Disadvantages**

- **Memcached**: only bytes, no replication, no persistence.
- **Redis**: commands on one thread, more settings and more ways to misuse it.

## When to use it, and when not

**Use it when**

- **Redis**: the default, above all if you need more than get and set.
- **Memcached**: a very large, simple cache that may be lost at any time.

**Avoid it when**

- Either of them, if an in-process cache or the database itself is fast enough.
- Memcached for sessions that must survive a restart.

## Interview questions

**Why might Memcached beat Redis?** Plain gets and sets on a large multi-core machine. Running several Redis instances on that machine narrows the gap.

**Can Redis replace your database?** For data you can rebuild, yes. As the only home of important data, only with AOF, replicas, backups and a clear understanding of what a failover loses.

## Exercises

1. Choose: HTML fragments for a high-traffic site; a live leaderboard; login sessions.
2. Explain leases using the race described in Topic 02.

<details><summary>Answers</summary>

1. Either; Redis sorted set; Redis with persistence, so a restart does not log everyone out.
2. The reader's miss returns a token. The writer's delete cancels it. The reader's late write of the old value is then refused.
</details>

## Summary

Memcached stores plain bytes over many threads and nothing else. Redis offers data structures, persistence and replication, with commands on a single thread. Take Redis by default. With Memcached the client chooses the server, so use consistent hashing. Leases solve the race of a late writer and stampedes together.

## Quiz

1. What can Memcached values be?
2. Which of the two uses many threads for commands?
3. Who decides which Memcached server holds a key?
4. What happens with `hash % N` when a server fails?
5. What is a lease?

<details><summary>Quiz answers</summary>

1. Plain bytes, up to 1 MB by default.
2. Memcached.
3. The client, by hashing the key.
4. Nearly all keys move to other servers.
5. A token given on a miss that permits filling the key, and that a delete cancels.

</details>

## Runnable code

- [code/leases.ts](code/leases.ts): Leases that stop stale writes and stampedes, and how many keys move when a cache server is lost

---

← [CDNs](../07-cdn/) · [Module index](../) →
