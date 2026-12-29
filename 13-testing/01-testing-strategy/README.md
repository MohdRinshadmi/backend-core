# Topic 01 — Testing Strategy

> Tests are not about having many of them. They are about catching real bugs quickly, saying where the bug is, and staying quiet when nothing is wrong.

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
| [resources.md](resources.md) | Books, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**Checking a car on the production line.**

Each part is checked on its own bench first: is this bolt the right size, does this pump give the right pressure? That is fast and cheap, and when a check fails you know exactly which part is bad (**unit tests**). Then parts are checked together: does the pump fit the engine, do the wires reach (**integration tests**). Finally a few finished cars go round the test track (**end-to-end tests**).

You cannot test every bolt by driving the car round the track: it is slow, and when the car breaks down you do not know why. And testing only the bolts tells you nothing about whether the wires reach.

## The problem

A test suite costs time to write, time to run and time to maintain. It pays back in three ways:

| What a suite should do | What goes wrong |
|---|---|
| **Catch real bugs** before users do | Tests only cover the easy code, or check the wrong thing |
| **Run fast**, so people run it often | 20-minute suites that people skip or batch |
| **Fail only for real reasons, and say where** | Flaky tests nobody trusts, failures that point at 40 files |

The shape of the suite decides most of this.

## Test levels

| Level | Tests | Speed | When it fails |
|---|---|---|---|
| **Unit** | One function or class, no network or disk | Milliseconds | Points at one function |
| **Integration** | Your code with real infrastructure: a database, a queue, HTTP | Tenths of a second | Points at one module and its query or config |
| **End-to-end** | The whole system through its public interface | Seconds | "Something in checkout is broken" |

Other names you will meet: component tests, API tests (Topic 05), contract tests (Topic 06). They fit between unit and end-to-end.

## Suite shapes

From the script: the same 400 bugs of four kinds (logic in one function, wiring with the database and config, broken contracts between services, broken multi-step flows), and three suites. The assumptions are written at the top of the script: how long each kind of test runs, how much code it runs, how often it is flaky.

| Suite | Tests | Run time | Bugs caught | Red for nothing | Files to check when red |
|---|---|---|---|---|---|
| Unit tests only | 1,200 | 0.1 min | 235 (59%) | 0.6% of runs | 1 |
| **Pyramid**: 900 unit, 150 integration, 12 e2e | 1,062 | 2.5 min | **389 (97%)** | 7.7% of runs | 6 |
| Ice-cream cone: 80 unit, 40 integration, 140 e2e | 260 | 21.2 min | 400 (100%) | **50.6% of runs** | 21 |

- **Unit tests only** are fast and precise but blind to wiring, contracts and flows: 41% of bugs get through.
- **The ice-cream cone** (mostly end-to-end) catches everything, but takes 21 minutes, is red for no reason on half of all runs, and points at 21 files. People stop trusting it and start clicking "re-run".
- **The pyramid** catches almost as much, in a few minutes, and usually says where.

The **testing trophy** (Kent C. Dodds) puts more weight on integration tests than the pyramid does. For backends that talk mostly to a database, that is often right: an integration test against a real database is cheap and catches the most bugs. Both shapes agree on the important part: **few end-to-end tests**, covering the critical journeys only.

## Test behavior, not structure

From the script, two tests for a cart total, run against three versions of the code:

| Version | Behavior test: inputs → total | Implementation test: which helpers ran |
|---|---|---|
| v1 | pass | pass |
| v2: a safe refactor, same results | pass | **FAIL** |
| v3: a real bug, the quantity is ignored | **FAIL** | pass |

The implementation test failed on a safe refactor and passed on a real bug. It is worse than no test: it costs time, gives false alarms, and still lets the bug through.

A good test checks what a caller can see: return values, HTTP responses, rows in the database, messages sent. It does not care which private helpers ran or in which order.

## What to test, and what not

- **Test** business rules, edge cases (empty, zero, one, many, maximum), error paths, anything that broke before (a regression test for every bug fixed).
- **Test** each integration you own: your SQL, your queue consumer, your HTTP client configuration.
- **Do not test** the framework or the language: that Express routes requests, that `JSON.parse` works.
- **Do not test** trivial code with no logic: getters, constants.
- **Do not chase 100% coverage** (Topic 10). Chase confidence in the parts that matter.

## In production

- The whole fast suite runs on every push in a few minutes (Module 11 Topic 08). Slow suites run in parallel shards.
- A small set of end-to-end smoke tests runs after each deploy, against the real environment.
- Flaky tests are quarantined and fixed, never just retried forever.
- Every production bug gets a test at the lowest level that can catch it.
- Tests are code: reviewed, refactored and deleted when they stop being useful.

## Common mistakes

- Most effort in slow end-to-end tests.
- Only unit tests, with every dependency mocked, so wiring bugs ship.
- Tests that check internal calls instead of results.
- Accepting flaky tests as normal.
- Writing tests after the code is "done", only to raise a coverage number.
- One giant test that checks twenty things, so a failure says nothing.

## Advantages and disadvantages

**Advantages**

- Change code without fear: refactors and upgrades become routine.
- Bugs found in seconds on a laptop, not days later in production.
- Tests document how the code is meant to behave.

**Disadvantages**

- Writing and maintaining tests costs time, often as much as the code.
- Bad tests (flaky, slow, tied to structure) slow a team down more than they help.
- Tests only find the bugs you thought to look for.

## When to use it, and when not

**Use it when**

- Code will live for more than a few weeks or be changed by more than one person: that is almost all backend code.

**Avoid it when**

- A throwaway script or a spike to learn something. Then delete it, or write tests before it becomes real code.

## Interview questions

**What is the test pyramid, and why that shape?** Many fast unit tests at the bottom, fewer integration tests, very few end-to-end tests on top. Lower tests are faster, less flaky and point at the cause. Higher tests catch wiring and flow bugs. The shape gives the most confidence per minute of run time and per hour of maintenance.

**What makes a test bad?** It is flaky, slow, or tied to the implementation, so it fails on safe refactors and misses real bugs. Or it checks nothing meaningful. Or it fails without saying where the problem is.

## Exercises

1. A suite takes 40 minutes and fails for no reason on 1 run in 3. What do you change first?
2. Why is "which helpers ran, in which order" a bad thing to assert?

<details><summary>Answers</summary>

1. Find the flaky tests, quarantine and fix them. Then move what the slow end-to-end tests check down to integration and unit tests, keeping a few end-to-end tests for the critical journeys.
2. It ties the test to the structure. A refactor that keeps the results breaks it, and a bug that keeps the structure passes it.
</details>

## Summary

A test suite should catch real bugs, run fast, fail only for real reasons, and say where. In the script, unit tests alone missed 41% of bugs. A suite of mostly end-to-end tests caught everything but took 21 minutes, was red for nothing on half its runs, and pointed at 21 files. A pyramid caught 97% in 2.5 minutes. Test behavior, not structure: the implementation test failed on a safe refactor and passed on a real bug. Write a test for every bug you fix, at the lowest level that catches it.

## Quiz

1. Name the three main test levels and what each is best at.
2. What is an ice-cream cone suite, and why is it a problem?
3. What does the testing trophy change compared with the pyramid?
4. What should a good test assert?
5. Where should a regression test for a production bug go?

<details><summary>Quiz answers</summary>

1. Unit: logic in one function, fast and precise. Integration: your code with real infrastructure. End-to-end: whole user journeys.
2. Mostly end-to-end tests: slow, flaky, and failures do not say where the bug is.
3. It gives integration tests the biggest share, since they catch the most bugs per cost in many backends.
4. What a caller can observe: outputs, responses, stored data, messages sent.
5. At the lowest level that can catch it.

</details>

## Runnable code

- [code/strategy.ts](code/strategy.ts): Three suite shapes against the same 400 bugs (bugs caught, run time, false reds, files to check), and a behavior test against an implementation test across a refactor and a real bug

---

← [Module index](../) · [Unit Tests](../02-unit-tests/) →
