# Test Doubles — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/doubles.ts`. Why does the dummy test pass with `{} as never` for the user store?
2. Why does the real SQLite store allow two accounts?
3. Why does the fake-timer test need `setImmediate` between ticks?

## B. Build

4. Add a test, using a stub that throws, for "if the mailer fails, the user is still created". Should signup then succeed?
5. Make the hand-written mock in part 2 behave like the buggy database. Does the shared suite now fail for it too?
6. Write a fake payment provider with `charge(amount, idempotencyKey)` and run a shared suite against it and a second implementation.
7. Use `mock.method` to make `Math.random` return fixed values, and restore it afterwards.

## C. Reason

8. A test has eight mocks. What does that tell you?
9. Should you mock the HTTP client when testing a service that calls a third-party API?
10. Mock or fake for a repository in service-level tests?
