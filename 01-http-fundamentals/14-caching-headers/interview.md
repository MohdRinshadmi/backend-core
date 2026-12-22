# Caching Headers — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does `max-age` do?
2. `no-cache` or `no-store`?
3. `public` or `private`?

## Intermediate

4. How does cache busting work?
5. What does `stale-while-revalidate` do?
6. Browser and CDN need different lifetimes. How?

## Advanced

7. What is web cache poisoning?
8. How would you cache a page that is the same for all except a username?
9. What happens without any caching header?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Sets how many seconds a response may be reused without asking the server.

**2.** `no-cache` stores but revalidates each time. `no-store` never stores.

**3.** `public` allows shared caches. `private` limits storage to the user's browser.

**4.** The filename contains a hash of the content. New content has a new URL, so the old copy never matters.

**5.** Allows a stale copy to be used straight away while a fresh one is fetched in the background.

**6.** `max-age` for browsers and `s-maxage` for shared caches.

**7.** An attacker uses an input that changes the response but is not in the cache key, so a harmful response is stored and served to everyone.

**8.** Cache the common page and load the personal part separately, or assemble it at the edge.

**9.** Caches may estimate freshness, commonly as a fraction of the time since `Last-Modified`. So always be explicit.

</details>
