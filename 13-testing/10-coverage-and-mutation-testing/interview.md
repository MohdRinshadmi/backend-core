# Coverage and Mutation Testing — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does code coverage measure?
2. What is the difference between line and branch coverage?
3. What is mutation testing?

## Intermediate

4. Is 100% coverage a good goal?
5. What is an equivalent mutant?
6. How would you use coverage in code review?

## Advanced

7. How do you make mutation testing fast enough for CI?
8. A team has high coverage and still ships bugs. How do you investigate?
9. How do V8 coverage and Istanbul coverage differ?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Which code ran during the tests: lines, statements, branches or functions. Not whether anything checked the results.

**2.** Line coverage counts lines that ran. Branch coverage counts each side of every decision, so a one-line condition with an untested side shows up as a gap.

**3.** Making many copies of the code, each with one small bug, and running the tests on each. Killed mutants are behavior the tests check. Survivors are missing tests or equivalent mutants.

**4.** No. It is easy to reach with tests that check nothing, and the last part is often low-value glue code. Use coverage to find untested code, with diff coverage or a ratchet instead of a fixed target.

**5.** A mutant that does not change behavior, so no test can kill it. It needs a human to recognize it, and sometimes means the code can be simplified.

**6.** Look at the uncovered lines in the diff and ask whether each one should have a test, especially new error paths and branches.

**7.** Per-test coverage analysis (run only covering tests), mutating only changed files, incremental mode, stopping at the first failing test, and a full run nightly.

**8.** Look at mutation scores and assertions on the code where bugs appear, at where the bugs come from (wiring, contracts, data the tests never use), and at whether tests check behavior or only run code.

**9.** V8 coverage reads counters from the engine with no code changes, so it is fast and exact for what V8 runs. Istanbul rewrites the source to add counters, which is slower but maps exactly to source-level branches.

</details>
