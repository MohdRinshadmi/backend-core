# Property-Based Testing — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A stateful test for an LRU cache
Generate random sequences of `get`, `set` and `delete` against an LRU cache and a simple model (an array in recency order). After each command, compare. Plant an eviction bug and see how short the shrunk sequence is.

**Hint:** fast-check's `fc.commands` and `fc.modelRun` do this. Write it by hand first.

## 2. Integrated shrinking
The script shrinks values directly, so mapped generators need a `back` function. Rewrite the library to shrink the random choices that produced a value instead (as Hypothesis does), so `map` needs no inverse.

## 3. Properties for a money library
Write properties for `add`, `multiply` and `allocate(amount, ratios)` on integer cents: allocation sums to the amount exactly, no part is negative, and the parts are in the ratio within one cent.

## 4. Find a real bug
Pick an open-source parser (a query-string, cookie or date library). Write a round-trip property, run it for a million cases, and report what you find.
