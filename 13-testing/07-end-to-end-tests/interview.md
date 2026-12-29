# End-to-End Tests — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an end-to-end test?
2. Why are end-to-end tests slow and flaky?
3. How many should you have?

## Intermediate

4. How do you test asynchronous flows end to end?
5. How do you manage test data for end-to-end tests?
6. What are smoke tests?

## Advanced

7. How do you deal with flaky tests in a large organization?
8. Where should end-to-end tests run in a delivery pipeline?
9. How do you make end-to-end failures quick to diagnose?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A test of a complete user journey through the whole deployed system.

**2.** Many components, networks, timing, shared environments and data. Each step can be slow or vary.

**3.** Few: one per critical journey, usually 5 to 20.

**4.** Poll for the expected outcome (status, email, event) with a timeout, never fixed sleeps.

**5.** Each test creates unique data through the API. Throwaway environments, or cleanup by test run ID.

**6.** A few quick end-to-end checks after a deploy that confirm the system basically works, and trigger a rollback if not.

**7.** Measure flakiness per test, quarantine automatically with an owner and a deadline, report retries, and fix root causes, treating flakes as possible product bugs.

**8.** On PRs against an ephemeral environment if fast enough, after each deploy as smoke tests, and continuously as synthetic monitoring.

**9.** Trace IDs on every request, named steps, logs and screenshots or traces saved on failure.

</details>
