# CDNs — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Observe

**1.** `cf-cache-status`, `x-cache` or similar. `Age` is the number of seconds the response has been stored.

**2.** 50 without, 1 with.

**3.** The answers differ. Only responses that may be stored in a shared cache may be shared, so the second request goes to the origin itself.

## B. Build

**4.** One year and immutable; `s-maxage=60, stale-while-revalidate=300`; `private, no-store`; `public, s-maxage=30`.

**5.** Keep only known parameters and sort them. The script's `cacheKey` does this.

**6.** Reduce `Accept-Language` at the edge to `de` or `en` and put that into the key. Separate URLs, such as `/de/`, are simpler still.

**7.** Sign path and expiry with an HMAC, and have the edge check both. The CDN can cache the file, because the signature is not part of the cache key.

## C. Reason

**8.** Cached HTML refers to files that the deploy deleted. Keep old assets for some weeks.

**9.** A personal page was stored in the shared cache. Purge it and switch off caching for that path at once, then correct the headers, find out who was affected, and report it.

**10.** Yes. For each edge, 5,000 requests become one, and nobody sees data older than about five seconds.
