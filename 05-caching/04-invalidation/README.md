# Topic 04 — Cache Invalidation

> Invalidation is telling a cache that its copy is wrong. First decide how wrong you can afford to be, then choose the simplest method that achieves it.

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

You move house. Changing your address **at the town hall** takes one minute. But your old address is also with the bank, the dentist, three shops, your aunt and a magazine (**derived copies**). Who tells them all?

- **TTL**: everyone asks again once a year. Simple, and out of date for up to a year.
- **Delete on write**: you write to each of them, and forget the dentist.
- **Versioned key**: everyone stores only "see the town hall register, edition 7". A new edition makes all old notes worthless at once.
- **Change data capture**: the town hall itself sends a notice for each change, even those you did not make yourself.

## The methods

| Method | Staleness | Effort | Good for |
|---|---|---|---|
| TTL only | Up to the TTL | None | Most things |
| Delete on write | Milliseconds | Must find every key | Single entities |
| Versioned keys | None | One version lookup | Groups of keys |
| Tags | Low | Tag index | CDN pages |
| Change data capture | About a second | Infrastructure | Many writers |

**Start with the question "what if this were 60 seconds old?"** If the answer is "nothing", use a TTL and stop.

## The difficult part: derived data

Deleting `user:42` is easy. But user 42 also appears in `team:7:members`, `search:ada`, `dashboard:acme`. Ways out:

**Cache entities, not pages.** Store lists as IDs, then fetch the entities with `MGET`. A change to one user invalidates one key.

**Version the namespace:**

```ts
const v = await redis.get(`ver:team:${teamId}`) ?? "0";
const key = `team:${teamId}:v${v}:members:page:${page}`;
// on any change to the team:
await redis.incr(`ver:team:${teamId}`);      // every page of that team is unreachable at once
```

Old entries are never read again and expire by TTL. No scanning and no list of keys to maintain.

**Tags:** record which keys depend on `user:42`, and purge by tag. Several CDNs support this natively ("surrogate keys").

## Change data capture

Invalidation in application code misses changes made by migrations, admin scripts and other services. CDC tools such as Debezium read the **database log**, so they see every committed change and can delete the right keys. Because they act after commit, a failed write never invalidates anything.

## Across layers

Purging Redis does nothing for browsers and CDNs. Work from the inside out: database → Redis → CDN purge. Browsers cannot be purged, so give personalised data a short or zero `max-age`.

## In production

- Write down, for each cached item, the longest time it may be wrong. Show the list to the product team.
- Add jitter to every TTL.
- Compare a small sample of hits with the database, and alert when too many differ.
- Give support staff a button that purges one customer's data. They will need it.

## Common mistakes

- Using `KEYS user:*` to delete a group.
- Deleting inside a transaction *before* commit. A reader reloads the old value immediately.
- Giving thousands of entries the same TTL at the same moment, so they all expire together. Add ±10% jitter.

## Advantages and disadvantages

**Advantages**

- Shorter staleness than with a TTL alone, so you can cache for longer.
- Version keys and tags handle whole groups with one step.

**Disadvantages**

- Each method can miss a case, such as a script or another service.
- The more places that keep copies, the harder it gets.

## When to use it, and when not

**Use it when**

- Users notice outdated data, or it does harm.
- The same entity appears in many cached answers: versions or tags.

**Avoid it when**

- Nobody minds data that is a minute old. Then a TTL is enough.
- Data that must always be exact. Do not cache it.

## Interview questions

**Why is invalidation called hard?** The thing that changed often does not know who copied it, and there is always a gap between the change and the notice.

**How would you cache a news home page?** CDN with a TTL of 10–30 seconds plus `stale-while-revalidate`, and a purge by tag for urgent corrections.

## Exercises

1. A product's price changes. List every cache that may hold the old one.
2. Design caching for a user's permissions. How stale may it be?

<details><summary>Answers</summary>

1. Browser, CDN, HTML fragments, product key, category lists, search index, cart.
2. Seconds at most. Version the key per user, raise it on every role change, and check sensitive actions against the database.
</details>

## Summary

Ask first how old the data may be. Often a TTL is enough. Otherwise delete on write after commit, cache entities rather than whole pages, and use versioned keys or tags for groups. If many programs write, take changes from the database log. Keep a TTL in every case as a safety net.

## Quiz

1. What is the first question about invalidation?
2. How does a versioned key invalidate a whole group?
3. When must you delete the key: before or after COMMIT?
4. What does CDC see that application code may miss?
5. Which cache can you not purge?

<details><summary>Quiz answers</summary>

1. How old may this data be?
2. Raising the version makes all old keys unreachable.
3. After.
4. Changes by scripts, migrations and other services.
5. The user's browser.

</details>

## Runnable code

- [code/invalidation.ts](code/invalidation.ts): A forgotten copy, versioned keys, a delete before COMMIT, and invalidation driven by the database's own change log

---

← [Redis](../03-redis/) · [Stampedes, Hot Keys and Other Failures](../05-stampedes-and-hot-keys/) →
