# Test Data and Isolation — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/test-data.ts`. Why does "empty cart costs 0" fail more often than the others?
2. Why do the read-only tests never fail, even with the shared fixture?
3. Why is the random-age failure rate about 11%?

## B. Build

4. Write a `cartItem` factory and rewrite the cart tests so each shows only the fields it needs.
5. Add a fifth email scheme to part 3 that uses `process.pid`. Does it work with worker threads? Why?
6. Seed the random factory in part 4 and print the seed and age when the test fails.
7. Write a builder with a fluent API: `aCustomer().gold().aged(16).withItem("mug", 10).build()`.

## C. Reason

8. Your suite passes in CI on one worker and fails on four. Where do you look?
9. Should tests share one big seeded database to save time?
10. When is randomness in test data useful?
