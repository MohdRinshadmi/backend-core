# Unit Tests — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A rule engine, test first
Write a discount engine (percentage coupons, fixed coupons, minimum order, one coupon per order, expiry) test-first: one failing test, then the code to pass it.

## 2. Make it testable
Take a function that reads `Date.now()`, `Math.random()`, `process.env` and a global config. Refactor it so that all of these are inputs, without changing callers.

**Hint:** default parameters keep existing callers working.

## 3. Money
Write and test a money module that stores amounts in integer cents, splits a bill into N parts that add up exactly, and formats for two locales.

## 4. Your own mini runner
Write a 50-line test runner: `test(name, fn)`, async support, a timeout per test, and a summary. Compare it with `node:test`.
