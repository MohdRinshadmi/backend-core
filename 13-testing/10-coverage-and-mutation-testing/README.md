# Topic 10 — Coverage and Mutation Testing

> Coverage tells you which lines ran during the tests. It does not tell you whether any test would notice if those lines were wrong. Mutation testing does: it breaks the code on purpose and counts how often the tests catch it.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A fire drill.**

Coverage is a list of the rooms the safety inspector walked through. Walking through a room does not mean they checked the smoke detector. A mutation test is lighting a small, safe fire in each room and counting the alarms that go off. A room the inspector walked through with a dead detector is exactly what it finds.

## The problem

Teams set a coverage target (80%, 90%, 100%) and treat it as a measure of test quality. But a line counts as covered when it **runs**, whether or not anything checks its result.

From the script: one pricing module (subtotal, member discount, coupon, free shipping, rounding, and a checkout check) and three test suites, all green:

| Suite | Line coverage | Mutants killed |
|---|---|---|
| A. Runs everything, checks only `typeof` | **100%** | **1 of 33 (3%)** |
| B. Five typical examples | 93% | 21 of 33 (64%) |
| C. Examples plus boundaries | 100% | 30 of 33 (91%) |

Suite A has perfect coverage and catches almost nothing. Suite B has *lower* coverage than A and catches 21 mutants to A's 1.

## How coverage is measured

The engine counts how often each piece of code runs. In Node, V8 does this itself: `NODE_V8_COVERAGE`, `node --test --experimental-test-coverage`, c8 and Vitest's `v8` provider all read the same counters. The script reads them directly through `node:inspector` (`Profiler.startPreciseCoverage`), the way those tools do. Istanbul (nyc, Jest's default) instead rewrites the code to add counters.

| Metric | Counts | Misses |
|---|---|---|
| **Line** | Lines that ran at least once | Part of a line: `a ? b : c` on one line is covered if either side ran |
| **Statement** | Statements that ran | Same, for one-line conditions |
| **Branch** | Each side of every `if`, `?:`, `&&`, `||`, `??` | Whether the result was checked |
| **Function** | Functions called at least once | Almost everything |

Branch coverage is the most useful of these. From the script, V8 reported for suite B: 93% of lines (13 of 14), and one block that never ran, `return false;`. B never tests checkout with an empty cart.

**What coverage is good for:** finding code that **no test runs at all**. Uncovered code is certainly untested. Covered code is only possibly tested.

## Why coverage targets go wrong

- **Goodhart's law:** when a measure becomes a target, it stops being a good measure. Suite A is what a team writes when the target is 100% and the deadline is Friday.
- Tests written after the fact, only to raise the number, call code without checking it.
- The last 10% is often error handling and glue code, the most expensive to test and the least valuable.
- One test can cover hundreds of lines (a big end-to-end test) without checking any of them.

Better uses:

- **Look at the uncovered lines in a PR**, not the total. "Is it fine that this new error path has no test?" is a good review question.
- **Diff coverage:** coverage of changed lines only (Codecov and Coveralls patch status, `diff-cover`). New code is held to a standard without a backlog.
- **A ratchet:** the total must not go down. No arbitrary target.
- A low number is a warning. A high number proves nothing.

## Mutation testing

A **mutant** is a copy of the code with one small change, the kind of slip a person makes: `>=` becomes `>`, `&&` becomes `||`, `+` becomes `-`, a condition becomes `true`, a string becomes empty. For each mutant, the tool runs the tests:

- tests fail: the mutant is **killed** (good, the tests noticed),
- tests pass: the mutant **survived** (no test checks that behavior).

**Mutation score** = killed / total. The script makes 33 mutants from 14 lines of code.

### What the survivors say

Each survivor is a test you are missing, or code that does not matter. B's survivors include:

```
line 3  "false" -> "true"    const { member = false, ... }
line 5  "*" -> "/"           for (const it of items) subtotal += it.price * it.qty;
line 7  ">=" -> ">"          if (member && subtotal >= 100) discount = subtotal * 0.1;
line 9  ">=" -> ">"          const shipping = subtotal >= 50 || country === "GB" ? 0 : 4.99;
```

These read like a to-do list: no test for a non-member over 100, no test with a quantity above 1, no test exactly at 100, none exactly at 50. B covers line 5 and line 7, but nothing checks the multiplication or the boundary. Suite C adds those tests (subtotals of 99, 100, 19, 20 and 50, a quantity of 3, two items, an unknown coupon, GB, rounding) and kills 30 of 33.

### Equivalent mutants

C's three survivors:

```
line 3  "" -> "mutated"      coupon = ""      (any non-SAVE5 default behaves the same)
line 3  "US" -> ""           country = "US"   (only "GB" matters)
line 8  "-" -> "+"           subtotal - discount >= 20
```

The last one is subtle: the discount is only non-zero when the subtotal is at least 100, and then both versions are true. The script checks all three against the real code on 462 inputs: the same price every time. These are **equivalent mutants**. No test can kill them, because they do not change behavior. Every tool has them, so 100% mutation score is rarely possible, and a person has to look at each survivor. Sometimes an equivalent mutant means the code can be simpler (here, the coupon check could use `subtotal` alone).

## What it costs

From the script, 99 suite runs (33 mutants × 3 suites) took about 30 ms, because the suites are tiny. Real suites are not. A model from the script's rate of 2.4 mutants per line:

| Scope | Cost |
|---|---|
| A 20,000-line service, a 4-minute suite, every mutant runs everything | 47,143 mutants × 4 min = **131 days** |
| The 40 lines a PR changed, only the tests that cover each mutant (~3% of the suite) | **11 min** |

Tools make it practical:

- **Only run the tests that cover the mutated code** (Stryker's `coverageAnalysis: "perTest"`).
- **Only mutate changed code**: incremental mode, or mutate the files in the PR diff.
- Stop at the first failing test for each mutant. Run nightly for the whole codebase.

Tools: **Stryker** (JavaScript and TypeScript, C#, Scala), PIT (Java), mutmut and cosmic-ray (Python), cargo-mutants (Rust).

## In production

- Coverage is collected in CI and shown on each PR, with the uncovered changed lines highlighted.
- Diff coverage or a ratchet, instead of a fixed target for the whole codebase.
- Branch coverage, not line coverage.
- Mutation testing on the core domain logic (pricing, permissions, money), on changed files in PRs or nightly.
- Survivors are reviewed: add a test, or accept as equivalent (and maybe simplify the code).

## Common mistakes

- Using coverage as a goal instead of a hint.
- Tests with no assertions, or assertions that only check types.
- Line coverage only, so one-line conditions hide untested branches.
- Running mutation testing on the whole codebase in every PR and giving up because it is slow.
- Treating every surviving mutant as a missing test (some are equivalent).
- Chasing 100% mutation score on glue code.

## Advantages and disadvantages

**Advantages**

- Coverage is cheap and finds code no test runs.
- Mutation testing measures whether tests check behavior, not just run it.
- Survivors point at exact missing tests: boundaries, operators, defaults.

**Disadvantages**

- Coverage numbers are easy to game and say nothing about assertions.
- Mutation testing is slow on big suites without per-test coverage and incremental runs.
- Equivalent mutants need human judgment.

## When to use it, and when not

**Use it when**

- Coverage: always, as a hint, on every PR.
- Mutation testing: important logic where a wrong operator costs money or security.

**Avoid it when**

- A fixed coverage target would push people to write assertion-free tests.
- Mutation testing on UI glue, generated code or code about to be deleted.

## Interview questions

**Is 100% code coverage a good goal?** No. Coverage counts lines that ran, not behavior that was checked. In the script, a suite with only `typeof` checks reached 100% and killed 1 of 33 mutants. Use coverage to find untested code, look at uncovered lines in each PR, prefer branch coverage, and use a ratchet or diff coverage instead of a fixed target.

**What is mutation testing?** The tool makes many copies of the code, each with one small bug (an operator flipped, a condition forced true), and runs the tests on each. If the tests fail, the mutant is killed. The share killed is the mutation score, and each surviving mutant points at a missing test, or is an equivalent mutant that no test can catch.

## Exercises

1. Why does the mutant `"*" -> "/"` on line 5 survive suite B?
2. A team has 95% line coverage and a 40% mutation score. What does that tell you?

<details><summary>Answers</summary>

1. Every item in B has quantity 1, and `price * 1` equals `price / 1`.
2. Most code runs during the tests, but most of it is not really checked: weak assertions, missing boundaries, or tests that only check that nothing crashes.
</details>

## Summary

Coverage counts what ran, not what was checked. In the script, a suite with only type checks reached 100% line coverage and killed 1 of 33 mutants. Five real examples had less coverage (93%, missing the empty cart) and killed 21. Adding boundary tests reached 100% and killed 30, and the last 3 were equivalent mutants that behave like the real code on all 462 inputs. Use coverage to find untested code, prefer branch coverage and diff coverage, and avoid fixed targets. Use mutation testing on important logic, only on changed code and only with the tests that cover each mutant: the same work on a 20,000-line service would take 131 days, and on one PR about 11 minutes.

## Quiz

1. What does line coverage measure?
2. Why can 100% coverage still miss bugs?
3. What is a surviving mutant?
4. What is an equivalent mutant?
5. How do tools make mutation testing fast enough?

<details><summary>Quiz answers</summary>

1. The share of lines that ran at least once during the tests.
2. A line can run without any assertion checking its result, and one-line conditions hide untested branches.
3. A changed version of the code that the tests still pass: no test checks that behavior.
4. A change that does not alter behavior, so no test can kill it.
5. Run only the tests that cover each mutant, mutate only changed code, stop at the first failure, run the full analysis nightly.

</details>

## Runnable code

- [code/mutation.ts](code/mutation.ts): Real V8 line coverage (through node:inspector) of three test suites for one pricing module, a small mutation tester with 33 mutants, the survivors of each suite, a brute-force check that the last survivors are equivalent, and a cost model

---

← [Property-Based Testing](../09-property-based-testing/) · [Module index](../) →
