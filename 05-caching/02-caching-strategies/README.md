# Topic 02 — Caching Strategies

> A strategy says who loads the cache, who updates it, and in which order. The order is where the bugs are.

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

A **school noticeboard** shows today's timetable, copied from the office's master list.

- **Cache-aside**: you look at the board. If it is blank, you ask the office and write the answer on the board yourself.
- **Read-through**: the caretaker does that for you.
- **Write-through**: the office updates list and board together, every time.
- **Write-behind**: changes go on the board first, and the office list is updated in the evening. If someone wipes the board at noon, the changes are lost.

When the timetable changes, the safest thing is to update the master list and then **wipe** the board. If two people *write* on it at the same moment, the older version may be what remains.

## The patterns

| Pattern | Read | Write | Use when |
|---|---|---|---|
| **Cache-aside** | App checks cache, then DB, then fills cache | App writes DB, then **deletes** the key | The default |
| Read-through | The cache loads for itself | — | A library or proxy supports it |
| Write-through | From cache | Cache writes DB synchronously | Reads follow writes closely |
| Write-behind | From cache | Cache now, DB later in batches | Counters, where some loss is acceptable |
| Refresh-ahead | Refreshed before expiry | — | Few very hot, slow keys |

## Cache-aside

```ts
async function getUser(id: string): Promise<User | null> {
  const key = `v1:user:${id}`;
  const hit = await redis.get(key);
  if (hit !== null) return JSON.parse(hit);
  const user = await db.findUser(id);
  await redis.set(key, JSON.stringify(user), "EX", user ? 300 : 30);   // null is cached briefly
  return user;
}

async function updateUser(id: string, patch: Partial<User>) {
  await db.updateUser(id, patch);      // 1. the source of truth
  await redis.del(`v1:user:${id}`);    // 2. then forget the copy
}
```

**Why delete and not update?** Two concurrent writers can update the cache in the opposite order to the database, leaving it wrong until expiry. Deleting is idempotent.

**Why database first?** If you delete first, a reader can reload the *old* value between your delete and your write.

## The race that remains

```
Reader: miss, reads old value from DB
Writer:                    updates DB, deletes key
Reader:                                           writes the old value into the cache
```

It is rare, because a read must straddle a whole write. It is also real. A **TTL** limits the damage. For stronger guarantees store a version and refuse to overwrite a newer one, or delete again after a short delay.

## When the cache fails

- **Reads:** treat a cache error as a miss, with a short timeout (say 50 ms). But consider whether the database survives.
- **Writes:** the DB write succeeded and the delete failed, so the entry is stale until its TTL. Retry from a queue, or drive invalidation from the database log (Topic 04).

## Two levels

In-process memory in front of Redis removes the network hop for very hot keys. Each instance then has its own copy, so use a TTL of a few seconds, or broadcast invalidations over Pub/Sub.

## In production

- Put caching in one place, a repository or wrapper, instead of spreading `redis.get` across the code.
- Delete after COMMIT, and repeat failed deletes from a queue.
- Fill the cache from the primary, or check the replica's position, for a few seconds after a write.
- Keep a switch that turns a cache off without a deploy. It is the quickest way to find out whether a bug comes from stale data.

## Common mistakes

- Deleting first and writing second.
- Updating the cached value instead of deleting it.
- Letting a cache error fail the whole request.
- Using write-behind for data you cannot afford to lose.
- Storing without a TTL, "because we invalidate anyway".

## Advantages and disadvantages

**Advantages**

- **Cache-aside**: simple, stores only what is used, and keeps working (slowly) without the cache.
- **Write-through**: reads right after writes are quick and correct.
- **Write-behind**: very fast writes, and fewer of them reach the database.

**Disadvantages**

- **Cache-aside**: the first read is slow, and a small race remains.
- **Write-through**: slower writes, and memory used for things nobody reads.
- **Write-behind**: data can be lost.

## When to use it, and when not

**Use it when**

- **Cache-aside** by default.
- **Write-behind** for view counters and similar numbers.
- **Refresh-ahead** for a few very hot and slow keys.

**Avoid it when**

- Write-behind for orders or money.
- Updating the cached value on write, where deleting would do.

## Interview questions

**Cache-aside versus write-through?** Cache-aside caches only what is read and survives cache failure, with a slow first read. Write-through keeps the cache warm but stores things nobody may read.

**Where can write-behind lose data?** If the cache dies before flushing. Never use it for money.

## Exercises

1. In the code, swap the order to delete-then-write and watch the stale value persist.
2. Implement a page-view counter that writes to SQL every 10 seconds.

<details><summary>Answers</summary>

1. The second scenario shows it.
2. `HINCRBY` in Redis. On a timer, atomically `RENAME` the hash, then add its values to SQL in one batch.
</details>

## Summary

Use cache-aside: read the cache, then the database, then fill the cache. On a write, change the database first and then delete the key. A small race remains, so always set a TTL, and use versions where it matters. Choose write-behind only for data whose loss you can accept.

## Quiz

1. In cache-aside, who fills the cache?
2. On a write, which comes first?
3. Why delete instead of updating the key?
4. Which pattern may lose data?
5. What limits the damage of the remaining race?

<details><summary>Quiz answers</summary>

1. The application, after a miss.
2. The database, then deleting the key.
3. Two writers could update cache and database in different orders.
4. Write-behind.
5. The TTL.

</details>

## Runnable code

- [code/strategies.ts](code/strategies.ts): Cache-aside with cached "not found" answers, and the two write orders under an unlucky interleaving

---

← [Caching Fundamentals](../01-caching-fundamentals/) · [Redis](../03-redis/) →
