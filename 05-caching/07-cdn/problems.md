# CDNs — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Finish the edge
Extend the script to a real HTTP proxy with `Vary`, `ETag` revalidation, `stale-if-error` and range requests.

## 2. Personal and fast
Deliver a product page in under 100 ms worldwide with the user's name and cart. Compare: shell plus API call, assembling at the edge, and no cache at all.

## 3. Analyse a hit ratio
Take CDN or proxy logs. Group the misses by cause: first request, expired, different key, not cacheable. Propose the three best changes.

**Hint:** compare keys after removing the query string.

## 4. Life without the CDN
Your CDN is down worldwide for an hour. Write the plan: DNS change, capacity of the origin, protection from attacks, and what you switch off.
