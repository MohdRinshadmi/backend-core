# Testing Strategy — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/strategy.ts`. Why does the unit-only suite miss 41% of the bugs?
2. Why is the ice-cream cone red for nothing on half its runs, with only 140 end-to-end tests?
3. Why did the implementation test pass on v3?

## B. Build

4. Change the script's pyramid to 600 unit, 400 integration, 12 e2e (a trophy). Compare it with the pyramid.
5. Add a fifth kind of bug, "performance", that only a load test catches. What do the suites now miss?
6. Add a behavior test for the cart that catches a rounding bug in the tax.
7. Write down the test plan for a "reset password" feature: which tests at which level?

## C. Reason

8. Your team has 95% coverage and still ships bugs every week. Where do you look?
9. A developer mocks the database in every service test. What can go wrong?
10. How many end-to-end tests should a typical service have?
