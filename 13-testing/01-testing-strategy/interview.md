# Testing Strategy — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What are unit, integration and end-to-end tests?
2. What is the test pyramid?
3. What is a regression test?

## Intermediate

4. Why are end-to-end tests expensive?
5. What does "test behavior, not implementation" mean?
6. What is the testing trophy, and when does it fit better?

## Advanced

7. How would you design a test strategy for a new microservice?
8. Your suite is slow and flaky. What is your plan?
9. How do you decide what not to test?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Unit: one function, no I/O. Integration: code with real infrastructure. End-to-end: the whole system through its public interface.

**2.** Many unit tests, fewer integration tests, very few end-to-end tests. That gives the most confidence per cost.

**3.** A test that reproduces a fixed bug, so it cannot come back unnoticed.

**4.** They are slow, flaky (more moving parts, timing, shared environments), hard to debug, and need a full environment and test data.

**5.** Assert what a caller can observe, not internal calls or structure, so refactors do not break tests and real bugs do.

**6.** More weight on integration tests. It fits backends whose risk is mostly in queries and wiring, where integration tests with a real database are cheap.

**7.** Unit tests for domain rules, integration tests with a real database and queue, API tests for each endpoint, contract tests with the services it talks to, a few smoke tests after deploy. All in CI in a few minutes.

**8.** Measure per test. Quarantine and fix the flaky ones (usually timing, shared data, order). Move checks down from end-to-end. Parallelize and shard. Make data setup fast.

**9.** No logic, no risk, or already tested by someone else (framework, libraries). Prefer testing through a public interface over testing every private piece.

</details>
