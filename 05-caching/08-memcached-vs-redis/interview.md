# Memcached vs Redis — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is Memcached?
2. Name three things Redis can do that Memcached cannot.
3. Which would you take by default?

## Intermediate

4. When is Memcached the better choice?
5. How is a Memcached cluster organised?
6. What is slab allocation?

## Advanced

7. Explain leases.
8. What happens to the database if one of ten cache servers is lost?
9. How would you move from Memcached to Redis without a cold cache?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A simple, distributed in-memory cache for plain values.

**2.** Data structures such as sorted sets, persistence, and replication.

**3.** Redis, since it covers more needs with one system.

**4.** For large, simple caches with very high throughput per machine, where losing data does not matter.

**5.** The servers do not know each other. The client chooses one by hashing the key.

**6.** Memory divided into classes with fixed chunk sizes, which avoids fragmentation and wastes a little.

**7.** On a miss, one client gets a token allowing it to fill the key. A delete cancels it. That prevents storing old values, and lets only one client rebuild.

**8.** With modulo hashing nearly everything misses, which can bring it down. With consistent hashing, a tenth misses. Large sites also keep spare servers for this case.

**9.** Read from Redis and, on a miss, from Memcached, storing in Redis. Send deletes to both. Switch Memcached off when its hits reach almost zero.

</details>
