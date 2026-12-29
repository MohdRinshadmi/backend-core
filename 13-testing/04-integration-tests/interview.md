# Integration Tests — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an integration test?
2. What do integration tests catch that unit tests miss?
3. Why must integration tests be isolated?

## Intermediate

4. How do you isolate tests on one database?
5. What is Testcontainers?
6. Why use the same database engine as production?

## Advanced

7. How would you make a slow integration suite fast?
8. How do you test concurrency bugs?
9. How do you test database migrations?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A test of your code together with real infrastructure such as a database or queue.

**2.** Wrong SQL, constraint and collation behavior, missing transactions, migration errors, configuration and connection settings.

**3.** Shared state makes results depend on order and timing, so tests become flaky and wrong.

**4.** Transaction rollback, truncation, a database or schema per test or worker, unique data per test.

**5.** A library that starts real services in Docker containers from test code and cleans them up.

**6.** Engines differ in SQL, types, locking and constraints. Tests on another engine prove nothing about production.

**7.** Infrastructure and migrations once per run, rollback per test, durability off, parallel workers with separate databases, fewer and smaller fixtures.

**8.** Several real connections running transactions at once, with barriers to force the bad interleaving, then assert the invariant.

**9.** Run them from empty and from the previous release with realistic data, in CI, and check the app's tests pass on the result.

</details>
