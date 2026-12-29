# Unit Tests — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/unit.ts`. Why does only one of the ten tests fail?
2. Why do none of the four typical `pageCount` cases fail?
3. Why is the hidden-clock test red for exactly 600 minutes?

## B. Build

4. Add `parseDuration` cases for "0s", "1h0m", and "99999999h". What should each do?
5. Write table-driven tests for a `slugify(title)` function, including unicode, punctuation and repeated spaces.
6. Write a `isTrialActive(startedAt, now)` for a 14-day trial, and test the exact boundary in two time zones.
7. Use `mock.timers` to test a function that debounces calls for 300 ms.

## C. Reason

8. A colleague's unit tests take 4 minutes for 2,000 tests. What do you suspect?
9. Should you unit-test private helper functions?
10. When is one test with several asserts fine?
