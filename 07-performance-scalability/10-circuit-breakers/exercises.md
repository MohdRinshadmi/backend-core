# Circuit Breakers and Bulkheads — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/breaker.ts`. How many calls reach the failed service with and without a breaker?
2. Draw the states and label every arrow.
3. Why a minimum number of requests?

## B. Build

4. Write a breaker that looks at the last 20 results.
5. Let the pause grow with each failed test.
6. Add a fallback with the last good value.
7. Give a service with three dependencies a bulkhead each, and show by test that one that hangs does not disturb the others.

## C. Reason

8. The breaker for the payment service opens and closes every minute. What is going on?
9. A breaker for "the database" in a service that needs it for everything. Useful?
10. A customer's faulty script causes 60% of all answers to be 400. The breaker opens. What went wrong?
