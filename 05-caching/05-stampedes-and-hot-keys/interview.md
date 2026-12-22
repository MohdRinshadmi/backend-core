# Stampedes, Hot Keys and Other Failures — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a cache stampede?
2. How do you prevent it?
3. What is a hot key?

## Intermediate

4. Explain stale-while-revalidate.
5. Stampede, avalanche, penetration: what is the difference?
6. What is a Bloom filter?

## Advanced

7. How does probabilistic early expiration work?
8. Design protection for a home page with 100,000 requests per second.
9. How do you start a system with an empty cache safely?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A popular entry expires, and many requests rebuild it at the same time.

**2.** Let one request load, and the others share the result or get the old value.

**3.** One key with so much traffic that a single server is overloaded.

**4.** After a soft expiry the old value is still returned, while one request refreshes it in the background.

**5.** One key expires; many expire together or the cache is lost; requests for things that do not exist.

**6.** A compact bit array that says "definitely not" or "probably yes".

**7.** Each reader may refresh early, with rising probability near the end and for slow loads. On average one does so in time, without coordination.

**8.** CDN with a short TTL and stale-while-revalidate, request collapsing at the shield, single flight at the origin, and a stored copy as a last resort.

**9.** Limit concurrency to the source, warm popular keys from yesterday's statistics, and raise traffic gradually while watching the database.

</details>
