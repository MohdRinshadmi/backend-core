# Topic 02 — Unit Tests

> Small, fast, exact tests for one piece of logic. Good ones run in milliseconds, fail for one reason, and do not care what time it is.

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

**Testing a calculator's keys one by one.**

Press 2, +, 2, =, and check it says 4. Press 9, ÷, 0 and check it says "Error". You do not need the whole office, the electricity bill or the time of day for that. Each check takes a second, and if one fails, you know exactly which key is broken.

## The problem

Business logic hides in small functions: prices, dates, limits, parsing, permissions. Bugs there are cheap to catch and expensive to find later. Unit tests check that logic directly: inputs in, outputs out, no database, no network, no clock.

## Tools

| Runner | Notes |
|---|---|
| **node:test** | Built into Node 18+. `describe`, `test`, `mock`, coverage, watch mode. No install |
| **Vitest** | Fast, Jest-compatible API, native TypeScript and ESM |
| **Jest** | The long-time standard, large ecosystem |

The ideas are the same in all three. This course uses `node:test`:

```ts
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { parseDuration } from "./duration.ts";

describe("parseDuration", () => {
  test("adds hours and minutes", () => {
    assert.equal(parseDuration("1h30m"), 5_400_000);
  });
  test("rejects spaces", () => {
    assert.throws(() => parseDuration("1h 30m"), /bad duration/);
  });
});
```

```bash
node --test                      # finds *.test.* files
node --test --watch              # re-run on change
npx tsx --test src/**/*.test.ts  # TypeScript through tsx
```

## Arrange, act, assert

Every unit test has the same three steps:

```ts
test("a 10% coupon lowers the total", () => {
  const cart = [{ price: 50, qty: 2 }];          // arrange
  const total = checkout(cart, { coupon: "TEN" }); // act: one call
  assert.equal(total, 90);                        // assert: the result
});
```

One behavior per test, and a name that says the rule. When "a 10% coupon lowers the total" fails, you know what broke without reading the code.

## Table-driven tests

Many cases, one shape: put them in a table.

From the script, a real `node:test` run of 10 table-driven tests for `parseDuration`:

| Run | Result |
|---|---|
| With a bug: days are missing | 9 passed, 1 failed, about 11 ms: `FAIL "1d is 86400000 ms": NaN !== 86400000` |
| After adding `d` | 10 passed |

```ts
const valid = [["90s", 90_000], ["5m", 300_000], ["1h30m", 5_400_000], ["1d", 86_400_000]];
for (const [input, ms] of valid) test(`${input} is ${ms} ms`, () => assert.equal(parseDuration(input), ms));
for (const bad of ["", "10", "5x", "1h 30m", "-5m"]) test(`rejects "${bad}"`, () => assert.throws(() => parseDuration(bad)));
```

Each case is its own test, so the failure names the exact input. Bad inputs get as much attention as good ones.

## Boundary values

Bugs gather at the edges: zero, one, the limit, one past the limit. From the script, `pageCount` with `floor` instead of `ceil`:

| Cases | Failures |
|---|---|
| 4 typical (100/10, 50/25, 300/20, 40/10) | **0**: all divide evenly |
| 6 boundaries (0, 1, 9, 10, 11, 101 items per 10) | **4**: 1/10, 9/10, 11/10, 101/10 |

For every input, ask: what about empty, zero, one, many, exactly the limit, one over, negative, very large, missing? That list finds more bugs than any number of typical values.

## Deterministic tests

A unit test must give the same result every time: no real clock, no real randomness, no network, no shared state.

From the script, "orders before 14:00 ship today". The test was written at 10:00 and passed. Run at every minute of the day (with `mock.timers` faking `Date`):

| Test | Result |
|---|---|
| The code reads the real clock | **Red 600 of 1,440 minutes**: 42% of the day |
| The clock is passed in: tests at 13:59, 14:00, 00:00, 23:59 | All 4 pass at any time |

Pass time, randomness and IDs **in** as inputs (or inject a clock and a random source). Then tests can check both sides of 14:00 on purpose, instead of by accident.

```ts
// the code takes "now" as a parameter, with the real clock as the default
export const shipsToday = (orderedAt: Date = new Date()) => orderedAt.getHours() < 14;
```

When you cannot change the code, `mock.timers.enable({ apis: ["Date", "setTimeout"] })` in `node:test` (or `vi.useFakeTimers()` in Vitest) controls time.

## Good unit tests

| Property | Means |
|---|---|
| Fast | Milliseconds. Thousands run on every save |
| Isolated | No order dependence, no shared state between tests |
| Deterministic | No real clock, random, network or file system |
| One reason to fail | One behavior per test |
| Readable | The name says the rule. The body is arrange, act, assert |
| Tests behavior | Inputs and outputs, not private helpers (Topic 01) |

Design helps: pure functions (output depends only on input) are trivial to test. Keep logic in pure functions and push I/O to the edges (Module 06 Topic 01). Code that is hard to test is often code that does too much.

## In production

- Unit tests run on save in watch mode and on every push in CI.
- Tests live next to the code (`price.ts`, `price.test.ts`) or in a mirrored `test/` folder.
- A bug fix starts with a failing test that reproduces it.
- Slow "unit" tests (over 50 ms) are a smell: they probably touch I/O.

## Common mistakes

- Testing only happy paths and round numbers.
- Reading `Date.now()` or `Math.random()` inside the code under test.
- Many asserts on unrelated behaviors in one test.
- Shared mutable state between tests, so order matters.
- Copy-pasted tests instead of a table.
- Testing private functions directly instead of the public behavior.

## Advantages and disadvantages

**Advantages**

- Milliseconds per test: instant feedback.
- Failures point at one function and one input.
- They push code towards small, pure, well-designed pieces.

**Disadvantages**

- They do not test wiring: SQL, config, other services (Topic 04).
- Too many fine-grained tests lock in the structure and make refactoring hard.

## When to use it, and when not

**Use it when**

- There is logic: rules, calculations, parsing, branching, state machines.

**Avoid it when**

- The code is mostly glue around a database or API: an integration test gives more confidence there.

## Interview questions

**What makes a good unit test?** Fast, isolated, deterministic, one behavior per test, named after the rule, and checking observable results rather than internals.

**How do you test code that depends on the current time?** Pass the time in as a parameter or inject a clock, so tests can set it. If that is not possible, use fake timers. Then test both sides of each time boundary on purpose.

## Exercises

1. What boundary values would you test for "free shipping on orders of 50 or more"?
2. A test passes on your laptop and fails in CI around midnight. What is the likely cause?

<details><summary>Answers</summary>

1. 49.99, 50, 50.01, 0, a negative amount, a very large amount, and how the amount is rounded.
2. The code reads the real clock, or a time zone difference between machines.
</details>

## Summary

Unit tests check one piece of logic: arrange, act, assert, one behavior per test, named after the rule. Table-driven tests cover many cases in one shape. In the script, `node:test` ran 10 cases in about 11 ms and named the one failing input. Test boundaries: four typical values found nothing, six boundary values found four failures. Keep tests deterministic: a test that read the real clock was red 42% of the day. Passing the clock in made it pass always and test both sides of the rule.

## Quiz

1. What are the three steps of a unit test?
2. Why put cases in a table?
3. Name five boundary values for a list input.
4. Why must a unit test not read the real clock?
5. Which built-in Node feature runs tests?

<details><summary>Quiz answers</summary>

1. Arrange, act, assert.
2. Many cases with one shape, each case reported by name, and easy to add more.
3. Empty, one item, two items, exactly the maximum, one over the maximum (and very large, duplicates).
4. The result would depend on when the test runs, so it becomes flaky.
5. `node:test`, with `node --test`.

</details>

## Runnable code

- [code/unit.ts](code/unit.ts): A real node:test run of table-driven tests that catches a planted bug, boundary values against typical values, and a clock-dependent test run at every minute of the day with mock timers

---

← [Testing Strategy](../01-testing-strategy/) · [Test Doubles](../03-test-doubles/) →
