# Test Data and Isolation — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does test isolation mean?
2. What is a test data factory?
3. Why run tests in random order?

## Intermediate

4. How do you keep parallel tests from colliding on a database?
5. When is random test data a problem?
6. What shared state besides data can break isolation?

## Advanced

7. A test fails only on CI, only sometimes. How do you investigate?
8. Fixture files or factories?
9. How do you design test data for end-to-end tests on a shared environment?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Each test's result depends only on itself and the code, not on other tests, order or leftovers.

**2.** A function that builds valid data with defaults, letting the test override only what matters.

**3.** To expose hidden dependencies between tests early.

**4.** Unique values (UUIDs, worker IDs), rollback per test, or a database or schema per worker.

**5.** When the test depends on the random field. Then it fails sometimes, and differently each time.

**6.** Globals and singletons, environment variables, mocks and timers, files, ports, the clock.

**7.** Get the seed and order of the failing run, rerun in that order, look for shared data and state, compare parallelism settings, check timing and resources.

**8.** Factories: they are local to each test, readable, and fixed in one place when the model changes. Fixture files are fine for read-only reference data.

**9.** Each test creates its own user or tenant with unique identifiers through the API, never relies on pre-existing data, and cleans up by run ID or relies on a throwaway environment.

</details>
