# Caching Strategies — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/strategies.ts`. What does "delete, then write" leave in the cache, and for how long?
2. Why are missing users cached for 30 seconds and found ones for 300?
3. Name the pattern: a CDN fetches a page from your server when it does not have it.

## B. Build

4. Write the race of a slow reader as a test.
5. Build a page-view counter that writes to SQL every ten seconds.
6. Add a timeout of 50 ms to cache reads.
7. Cache a function with two levels: memory for 2 s and Redis for 5 minutes.

## C. Reason

8. The DB write succeeds, and then the process dies before the delete. What do users see?
9. A colleague suggests write-behind for orders "because it is fast". What do you answer?
10. After a user edits their name, the next page shows the old one. The order is correct. What else could it be?
