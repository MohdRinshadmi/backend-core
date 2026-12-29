# Test Doubles — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a test double?
2. What is the difference between a stub and a mock?
3. Why fake the clock in tests?

## Intermediate

4. What is a fake, and when is it better than a mock?
5. What does "do not mock what you do not own" mean?
6. How does dependency injection help testing?

## Advanced

7. What are the classical and mockist schools of testing?
8. How do you keep fakes in sync with real implementations?
9. A suite passes with mocks, but production breaks. How do you prevent this?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Any object that replaces a real dependency in a test.

**2.** A stub provides canned answers (inputs). A mock records calls so the test can verify what the code sent (outputs).

**3.** Real time makes tests slow and flaky. A fake clock is instant and lets tests check exact boundaries.

**4.** A working, simpler implementation (an in-memory store). It behaves realistically across many calls and does not tie tests to specific calls.

**5.** Do not replace third-party systems with doubles that encode your assumptions. Wrap them in your own adapter, test the adapter against the real system, and double the adapter.

**6.** Dependencies are passed in, so tests can pass doubles without patching modules, and the dependencies are visible in the signature.

**7.** Classical (Detroit): use real collaborators, double only shared or slow dependencies, check state. Mockist (London): double all collaborators, check interactions. Classical tests survive refactors better. Mockist tests isolate failures more.

**8.** One shared test suite run against the fake and the real implementation in CI.

**9.** Integration tests for adapters against real infrastructure, contract tests for other services, verified fakes, fewer mocks of things you do not own.

</details>
