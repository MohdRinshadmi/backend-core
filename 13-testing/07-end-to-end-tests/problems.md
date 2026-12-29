# End-to-End Tests — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. An ephemeral environment
Spin up the whole system with Docker Compose in CI (Module 11 Topic 03), run five critical journeys, collect logs on failure and tear it down.

## 2. A flake hunter
Run an end-to-end suite 50 times in a loop. Record each test's pass rate and duration. Find the flakiest tests and their causes.

**Hint:** most flakes are sleeps, shared data, order dependence or real races.

## 3. Synthetic monitoring
Turn the sign-up and checkout journeys into synthetic checks that run every 5 minutes against an environment, expose a pass/fail metric and alert after two failures in a row.

## 4. Playwright journey
Write a Playwright test for a web checkout with network stubs for the payment provider, trace recording on failure, and no fixed waits.
