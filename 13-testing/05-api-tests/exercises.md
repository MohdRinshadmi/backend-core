# API Tests — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/api.ts`. Why does "400 with field errors" pass on both versions?
2. Why does the access-control bug return 200 in the first version?
3. Why do the two idempotent requests in the fixed version return the same order?

## B. Build

4. Add `DELETE /orders/:id` with tests: owner gets 204, another user gets 404, a second delete gets 404.
5. Add a body size limit of 10 KB and a test that a 20 KB body gets 413.
6. Write a `checkedFetch` wrapper that validates every JSON response against a schema per route, and use it in all tests.
7. Add optimistic locking to `PUT /orders/:id` with a `version` field, and test that a stale version gets 409.

## C. Reason

8. Should API tests use the real payment provider's sandbox?
9. A team only tests the status code of each response. What can slip through?
10. Can the same API tests run against production?
