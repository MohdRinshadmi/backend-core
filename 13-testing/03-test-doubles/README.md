# Topic 03 — Test Doubles

> Stand-ins for the slow, unpredictable or expensive parts of a system, so a test can focus on your logic. Useful in the right place, and dangerous when they replace the thing you most need to test.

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

**Stunt doubles and crash-test dummies.**

A film uses a stunt double for the dangerous scene, so the star is not hurt. A car maker uses a crash-test dummy, not a person. Both are fine, because the scene is about the fall and the test is about the car.

But a crash-test dummy that is made of steel tells you nothing about what happens to a human. If the double behaves differently from the real thing in the way that matters, the test is a lie.

## The problem

Code talks to databases, payment providers, email services, clocks and queues. In a unit test, those are slow, cost money, give different answers each time, or have side effects you do not want (sending real emails). A **test double** replaces them.

The catch: the double behaves the way the test author **believes** the real thing behaves.

## Five kinds of double

From the script, a `signup` service with a user store, a mailer, a clock and an ID generator passed in as dependencies:

| Kind | What it is | Test from the script |
|---|---|---|
| **Dummy** | Passed in, never used | Invalid email is rejected before any dependency is used |
| **Stub** | Returns canned answers | `findByEmail` returns a user → "email taken" |
| **Spy** | Records how it was called | One welcome email, to the new user |
| **Mock** | Records calls, and the test checks them | No email sent when signup is refused |
| **Fake** | A working, simpler implementation | An in-memory Map as the user store |

People often say "mock" for all of them. The difference that matters: stubs and fakes **provide inputs** to your code; spies and mocks **check outputs** your code sends out (an email, an event, a charge).

```ts
import { mock } from "node:test";
const send = mock.fn();
signup("bob@shop.io", { users, mailer: { send }, now, newId });
assert.equal(send.mock.callCount(), 1);
assert.deepEqual(send.mock.calls[0].arguments, ["bob@shop.io", "Welcome!"]);
```

## When the double lies

From the script, the same two tests run against four implementations of the user store:

| Implementation | "Same email in other case is refused" | "Found after insert" |
|---|---|---|
| Hand-written mock | pass | pass |
| Fake (in-memory Map) | pass | pass |
| **Real SQLite** | **FAIL** | pass |
| SQLite with `COLLATE NOCASE` | pass | pass |

The mock and the fake both lowercased emails, because the author assumed that is what the database does. It is not: `WHERE email = ?` and `UNIQUE` are case-sensitive. With the real database, `Ann@Shop.io` and `ann@shop.io` became two accounts. Every unit test was green.

This is the main risk of doubles: **mocking what you do not own**. The SQL, the database's rules, the payment API's error codes, the queue's ordering: a double encodes your assumptions about them, and your assumptions are exactly what needs testing.

What keeps doubles honest:

- **Run one shared test suite against the fake and the real implementation** (the script's `sharedSuite`). If they disagree, the fake is wrong. These are sometimes called contract tests for fakes.
- **Test your own adapters against the real thing** in integration tests (Topic 04): your SQL against a real database, your HTTP client against a real or recorded server.
- **Prefer fakes over mocks** for stores and queues: a fake that really stores and finds things catches more than a stub that returns what you told it to.

## Fake timers

Retries, timeouts, debounces and schedules wait for real time. From the script, a retry with backoff of 1, 2, 4 and 8 seconds against a dependency that fails four times:

| | Time per test |
|---|---|
| Real timers, production delays | 15 s |
| Real timers, delays 20 times shorter | about 780 ms |
| **Fake timers** (`mock.timers`) | 15 s of virtual time in about 12 ms |

```ts
mock.timers.enable({ apis: ["setTimeout"] });
const result = withRetry(callApi, [1000, 2000, 4000, 8000]);
mock.timers.tick(1000);   // jump the clock; let promises settle between ticks
// ...
mock.timers.reset();
```

The clock is the one dependency you should almost always fake in unit tests (Topic 02).

## Where to put doubles

Use doubles at the **boundaries of your system**, for things that are slow, costly or have side effects:

| Double it | Do not double it |
|---|---|
| Email and SMS providers, payment providers | Your own pure functions and domain classes |
| Clock, randomness, ID generators | Your database, in your repository's own tests |
| Third-party HTTP APIs, in unit tests | Simple value objects, data structures |
| Slow or unavailable services in other teams' control | The thing the test is about |

Dependency injection (passing dependencies in, as in `signup(email, deps)`) makes doubles easy without any mocking library. Module-level mocking (`vi.mock("./db")`, `jest.mock`) works too, but it hides dependencies and couples tests to file paths.

## Over-mocking

Signs a test has too many doubles:

- The test sets up five mocks to check one line.
- It asserts the exact order and arguments of every internal call, so harmless changes break it (Topic 01).
- The test passes, the feature is broken, because every collaborator was mocked.

If a test needs many mocks, the code probably does too much, or the test should be an integration test.

## In production

- Unit tests double external services and the clock. Repository and adapter code is tested against real infrastructure.
- Fakes for shared dependencies live in one place and are checked by the same suite as the real implementation.
- Third-party APIs are covered by contract tests (Topic 06) or recorded responses, plus a few live checks.
- Mocks verify outgoing commands (email sent, charge made, event published), not queries.

## Common mistakes

- Mocking the database in the tests of the code that builds the SQL.
- Mocks that return what the test author expects, not what the real system returns.
- Checking every internal call, so refactors break tests.
- Fakes that drift from the real implementation, with no shared suite.
- Real sleeps in tests instead of fake timers.
- Forgetting to restore mocks, so they leak into other tests.

## Advantages and disadvantages

**Advantages**

- Fast, deterministic tests with no network, cost or side effects.
- You can create hard-to-reach cases: a timeout, a 503, a full disk.
- They force clear boundaries between your logic and the outside world.

**Disadvantages**

- A double encodes your assumptions, and can hide exactly the bugs you need to find.
- Heavy mocking ties tests to the implementation.
- Fakes need maintenance to stay true to the real thing.

## When to use it, and when not

**Use it when**

- The real dependency is slow, costly, non-deterministic or has side effects, and the test is about your logic.

**Avoid it when**

- The test is about the integration itself: your SQL, your HTTP client's configuration, your queue consumer. Use the real thing (Topic 04).

## Interview questions

**What is the difference between a stub, a mock and a fake?** A stub returns canned answers so the code can run. A mock records calls so the test can check what the code sent out. A fake is a working, simplified implementation, like an in-memory repository.

**What is the danger of mocking the database?** The mock behaves the way you think the database does. Wrong SQL, case sensitivity, constraints, transactions and migrations go untested, so tests pass and production breaks. Test data access code against a real database.

## Exercises

1. Which double would you use to check that an order confirmation event is published exactly once?
2. Why did the fake in the script pass the case-sensitivity test while the real database failed?

<details><summary>Answers</summary>

1. A spy or mock on the publisher, checking the call count and the event's content.
2. The fake was written with the author's assumption (lowercase keys). The real database compares case-sensitively. A shared suite run against both exposes the difference.
</details>

## Summary

Test doubles replace slow, costly or unpredictable dependencies: dummies, stubs, spies, mocks and fakes. Stubs and fakes provide inputs, and spies and mocks check outputs. In the script, a mock and a fake both passed a duplicate-email test that the real SQLite database failed, because they encoded the author's assumption. Keep doubles at the boundaries, test your own adapters against real infrastructure, and run one suite against fakes and real implementations. Fake timers turned a 15-second retry test into about 12 ms.

## Quiz

1. Name the five kinds of test double.
2. Which doubles check outputs, and which provide inputs?
3. What does "do not mock what you do not own" mean?
4. How do you keep a fake honest?
5. What does `mock.timers.tick(1000)` do?

<details><summary>Quiz answers</summary>

1. Dummy, stub, spy, mock, fake.
2. Spies and mocks check outputs. Stubs and fakes provide inputs.
3. Do not replace third-party systems with doubles based on your assumptions in the tests that matter. Wrap them in your own adapter, and test that adapter against the real thing.
4. Run the same test suite against the fake and the real implementation.
5. It moves the fake clock forward one second and runs the timers that are due.

</details>

## Runnable code

- [code/doubles.ts](code/doubles.ts): Five kinds of double for a signup service, one shared suite run against a mock, a fake and real SQLite (which finds a case-sensitivity bug), and a retry with backoff tested with fake timers and real timers

---

← [Unit Tests](../02-unit-tests/) · [Integration Tests](../04-integration-tests/) →
