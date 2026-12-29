# Integration Tests — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/integration.ts`. Why does the shared database fail 199 tests, not 200?
2. Why is rollback-per-test about as fast as no isolation at all?
3. Why does copying a template not beat running migrations here?

## B. Build

4. Make the tests safe on a shared database without any cleanup, by giving each test unique data. What must the count query change to?
5. Add 200 more migrations (tables with indexes). Now compare "new database + migrations" and "copy of a template".
6. Add an integration test for a "deduct stock" function that must never go below zero when called twice at once from two connections.
7. Write a Testcontainers setup for PostgreSQL that runs migrations once and isolates tests with a transaction each.

## C. Reason

8. A test passes alone and fails when the whole suite runs. What do you check?
9. Your integration suite takes 12 minutes. How do you speed it up?
10. Should integration tests run against a shared staging database?
