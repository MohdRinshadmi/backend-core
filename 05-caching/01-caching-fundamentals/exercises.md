# Caching Fundamentals — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Calculate

1. 10,000 requests per second, 95% hits. Database load? And if hits fall to 90%?
2. The cache takes 1 ms and the database 50 ms. What is the average at 90% hits?
3. You want to keep 200,000 profiles of 2 KB each. How much memory?

## B. Build

4. Run `code/hit-rate.ts`. How much does a cache for 1% of the items achieve?
5. Find the bug: `cache.get("orders:" + status)`.
6. Write `cacheKey(name, params)` so that the order of parameters does not matter.
7. Protect an in-process cache from callers who change the returned object.

## C. Reason

8. Adding a cache made a page slower. How can that be?
9. Cache it or not: exchange rates; a user's bank balance; a list of countries; search results for free text?
10. Redis goes down for five minutes. What should your service do?
