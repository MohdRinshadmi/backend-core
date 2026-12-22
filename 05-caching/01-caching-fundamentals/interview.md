# Caching Fundamentals — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a cache?
2. What is a TTL?
3. What is the hit rate?

## Intermediate

4. How do you decide whether to cache something?
5. What belongs in a cache key?
6. Process memory or Redis?

## Advanced

7. Why can a cache make a system more fragile?
8. How do you plan the size of a cache?
9. Your hit rate is 98%, and users still complain. Why?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A fast store with copies of data that is slow to fetch or compute.

**2.** The time after which an entry expires.

**3.** The share of lookups answered by the cache.

**4.** By read-to-write ratio, cost of producing it, how old it may be, and how often the same question comes again.

**5.** Everything that influences the result, plus a version for the format.

**6.** Memory is far faster but separate for each instance and lost on deploy. Redis is shared, and costs a network call.

**7.** The database gets sized for the reduced load. When the cache is lost, it faces many times more traffic than it can handle.

**8.** From the access distribution: simulate or measure hit rate against size, and stop where extra memory brings little.

**9.** Misses may be very slow, so p99 is bad. Or the cached data is out of date. Look at miss latency and staleness.

</details>
