# Cache Invalidation — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is cache invalidation?
2. What is the simplest method?
3. Why add jitter to TTLs?

## Intermediate

4. How do you invalidate a group of keys?
5. Why must deleting come after the commit?
6. Entities or complete pages?

## Advanced

7. How does CDC help with invalidation?
8. How do you make invalidation reliable?
9. How do you invalidate over several regions?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Removing or replacing a cached copy once the original has changed.

**2.** A TTL: the entry expires by itself.

**3.** So that many entries do not expire at the same moment.

**4.** With a version in the key, or with tags. Not with `KEYS`.

**5.** Before it, readers still see the old row and would cache it again.

**6.** Entities are easier to invalidate. Pages are faster to serve. Often both: pages for a short time, entities for longer.

**7.** It follows the database log, so it sees every committed change from any source, in order, and can continue after an outage.

**8.** Outbox or CDC with retries, deletes that can be repeated, a TTL as an upper limit, and measuring staleness.

**9.** Send changes to every region, and let each delete its keys after its local replica has the change. Otherwise it refills from old data.

</details>
