# Test Data and Isolation — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Find the hidden dependency
Write a tool that runs a test suite in many random orders and, when a test fails, bisects the tests that ran before it to find the one it depends on.

**Hint:** this is what pytest's `-p randomly` with bisection tools and Jest's `--randomize` help with.

## 2. Database factories
Write factories that insert related rows (an order with a customer, items and products), creating parents only when not given, all with unique values.

## 3. Snapshot of test data health
Scan a codebase's tests for shared mutable fixtures, fixed emails, fixed ports and `Math.random()` in test data. Report each.

## 4. Per-worker databases
Make a suite create one database per worker from a migrated template at start, and point each worker at its own database.
