# Testing Strategy — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Audit a real suite
Take a project you work on. Count tests per level, measure run time per level, and find the flakiest tests from CI history. Draw its shape and propose changes.

## 2. Where did the bugs come from?
Go through the last 20 production bugs of a project. For each, which test level could have caught it, and why did no test catch it?

**Hint:** most will be wiring, data or contract bugs, not logic.

## 3. Calibrate the model
Replace the assumptions at the top of `strategy.ts` with numbers measured on your own suite. Does the best shape change?

## 4. A test plan
Write a test plan for an order checkout with payment, stock reservation and email. Assign each risk to a test level and justify it.
