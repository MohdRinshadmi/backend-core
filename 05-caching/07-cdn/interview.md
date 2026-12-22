# CDNs — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a CDN?
2. What is an edge, and what is an origin?
3. What is a purge?

## Intermediate

4. `max-age` or `s-maxage`?
5. How do you publish new versions of static files?
6. How does a CDN speed up dynamic pages?

## Advanced

7. What is cache poisoning at a CDN?
8. How do you raise a hit ratio from 60% to 95%?
9. How do you protect the origin?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A network of servers around the world that caches content close to users.

**2.** The edge is the CDN server near the user. The origin is your own server.

**3.** Removing stored content from the CDN before it expires.

**4.** `max-age` applies to every cache. `s-maxage` overrides it for shared caches.

**5.** With a hash in the file name and a very long lifetime.

**6.** TLS ends nearby, and the CDN uses open, optimised connections to the origin.

**7.** An attacker uses input that changes the response but is not part of the key, so a manipulated response is stored for everyone.

**8.** Clean up keys, use longer `s-maxage` with purge by tag, add a shield, remove cookies from static paths, and avoid a wide `Vary`.

**9.** Accept only the CDN, by mTLS, a tunnel or address lists, change the address if it was ever public, and keep rate limits at the origin too.

</details>
