# Cache Invalidation — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. A product's price changes. List all places that may hold the old one.
2. Run `code/invalidation.ts`. Why does deleting `user:1` not repair the team page?
3. What happens when the key is deleted before COMMIT?

## B. Build

4. Cache a list with filters and pages for each tenant, and invalidate all of it after any change.
5. Write `tag(key, tags)` and `purgeTag(tag)` with Redis sets.
6. The delete fails because Redis is briefly unreachable. Make it reliable.
7. In the script, who notices the change made by the "admin script"?

## C. Reason

8. How old may a cached permission be?
9. You purge the CDN first, then Redis. What can go wrong?
10. 50,000 product keys are loaded at 09:00 with a TTL of one hour. What happens at 10:00?
