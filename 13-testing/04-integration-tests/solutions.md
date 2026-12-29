# Integration Tests — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The first test to run finds a clean database and passes. Every later test fails, either on the unique email or because it counts the earlier tests' orders.

**2.** A rollback throws away the changes without writing them to the database file, so there is almost no extra work.

**3.** The migrations are only 12 small statements in one transaction. Creating and copying files costs more than running them. With hundreds of migrations, the template wins.

## B. Build

**4.** Use an email like `test-${i}-${random}@shop.io`, and count only the orders of that test's customer: `SELECT COUNT(*) FROM orders WHERE customer_id = ?`.

**5.** Migrations per test get much slower, roughly in proportion to their number. The template copy stays about the same, since copying a file of a few hundred kilobytes is cheap.

**6.** `UPDATE stock SET qty = qty - 1 WHERE id = ? AND qty >= 1` and check the number of changed rows, or a `CHECK (qty >= 0)` constraint. Test with two connections (two `DatabaseSync` objects on the same file), and assert one success, one refusal, quantity 0.

**7.** In a global setup: start the container, set `DATABASE_URL`, run migrations. In each test: `BEGIN` on a shared client, `ROLLBACK` after. Stop the container in global teardown.

## C. Reason

**8.** Leftover data or state from other tests: rows, global variables, mocks not restored, environment variables. Run the suite in random order and with the test in different positions to find which test it depends on.

**9.** Start infrastructure once, migrate once, use rollback per test, turn off durability, run files in parallel with a database per worker, and move pure-logic checks down to unit tests.

**10.** No. Other people and systems change it, so tests become flaky and can damage shared data. Use throwaway infrastructure per run.
