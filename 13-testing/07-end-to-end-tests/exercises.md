# End-to-End Tests — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/e2e.ts`. Why does the `sleep(100)` failure count change between runs?
2. Why do all 100 shared-account journeys fail, not just some?
3. Why does a retry with new data almost always pass when the bug is real?

## B. Build

4. Make the polling helper report how long it waited and fail with the last status it saw.
5. Fix the duplicate-email bug with an idempotency check in the worker, and confirm all journeys pass.
6. Add a `traceparent`-style ID to every request of a journey and print it when the journey fails.
7. Write a retry wrapper that records which tests needed a retry, and print a "flaky tests" report.

## C. Reason

8. Your end-to-end suite has 400 tests and takes 50 minutes. What do you do?
9. Should end-to-end tests run against production?
10. A test fails once a week with "timeout". Is it a test problem or a product problem?
