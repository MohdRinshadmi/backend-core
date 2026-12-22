# Caching Strategies — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. All five patterns
Implement each behind one interface, with a simulated slow database. Compare read time, write time, stale reads and losses when the cache is wiped at random.

## 2. Find the interleavings
Write a small scheduler that runs two tasks step by step in every possible order. Use it to list all orders in which cache and database end up different.

**Hint:** generator functions are handy: each `yield` is a possible switch.

## 3. Safe write-behind
Make write-behind survive a crash of the process by logging to a file or a Redis Stream first. What have you now reinvented?

## 4. Measuring staleness
Sample 1% of cache hits, compare them with the database in the background, and report how many differ and for how long.
