# Topic 08 — Test Data and Isolation

> Most flaky tests are not about timing. They are about data: tests that share it, change it, collide on it, or depend on a random value without saying so.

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

**A shared kitchen.**

If every cook uses the same bowl and nobody washes it, the second cook's cake tastes of the first cook's soup, and which cake is ruined depends on who cooked first. Give each cook a clean bowl, and label the food with the cook's name, and it no longer matters who cooks when, or how many cook at once.

## The problem

A test is only trustworthy if its result depends on the code, not on:

- which tests ran before it,
- which other tests are running at the same time,
- a random value it did not choose,
- data that someone changed for another test.

## Shared fixtures

From the script: 12 tests share one "standard customer" object. Some tests change it (add to the cart, upgrade to gold, set the age to 16). Run in 200 random orders:

| Data | Red runs (of 200) |
|---|---|
| One shared fixture object | **200**: every order breaks something |
| A fresh object from a factory, per test | 0 |

Which tests failed depended on what ran before them: "empty cart costs 0" failed in 150 runs, "adult can buy wine" in 112, and so on. Each failure looks like a different bug, and none of them is one.

Rule: **every test builds its own data.** Shared, read-only reference data (countries, currencies) is fine if nothing can change it.

## Factories and builders

A **factory** returns a valid object with sensible defaults. The test overrides only what matters to it:

```ts
const customer = (over: Partial<Customer> = {}): Customer => ({
  id: nextId(), name: "Ann", tier: "basic", age: 30, country: "GB", cart: [], ...over,
});

test("gold customers get 10% off", () => {
  const c = customer({ tier: "gold", cart: [item({ price: 50 })] });   // only what the test is about
  assert.equal(total(c), 45);
});
```

From the script, the model gains a new required field, `country`. 30 tests build customers:

| How tests build data | Places to change |
|---|---|
| An object literal in each test | **30 tests** |
| A factory | **1**: the factory |

Factories also make tests easier to read: the test shows only the fields that matter. Libraries help (fishery, @faker-js/faker, test-data-bot), but a function with defaults is often enough. For the database, the factory inserts rows and returns them (`await createUser({ role: "admin" })`).

Avoid big shared **fixture files** (a JSON with 50 customers that every test uses). Nobody knows which test needs which customer, and nobody dares to change them.

## Parallel tests and unique data

Test runners use several workers. If they share a database, data must not collide. From the script, 4 real worker threads, 50 tests each, all inserting a user into one SQLite file with a unique email:

| Email in the test | Tests failed (of 200) |
|---|---|
| `test@shop.io` | **199** |
| `user<i>@shop.io` (a counter per worker) | **150**: every worker counts 0, 1, 2… |
| `w<worker>-<i>@shop.io` | 0 |
| `<uuid>@shop.io` | 0 |

A counter feels unique but is unique only inside one worker. Use a UUID, or include the worker ID (`process.env.VITEST_POOL_ID`, `JEST_WORKER_ID`, `process.pid`). Unique data also lets end-to-end tests run against shared environments (Topic 07). Other options are a database or schema per worker, or a tenant per test.

## Random data

Random values in test data can find surprises, but only when the test does not depend on them. From the script, "adult can buy wine" with a factory that picks a random age between 10 and 79, run 1,000 times:

| Test | Red |
|---|---|
| Age left random | **about 11%** of runs, each time a different age |
| The test sets `age: 30` | 0 |

Rules for random test data:

- **Set every field your test depends on explicitly.** Let randomness fill only the fields that should not matter.
- **Seed the generator** (`faker.seed(n)`) and print the seed when a test fails, so the failure can be replayed.
- If you want randomness to find bugs, do it on purpose, with property-based testing (Topic 09).

## Other shared state

Data is not only database rows:

| Shared thing | Isolation |
|---|---|
| Module-level variables, singletons, caches | Reset in `beforeEach`, or create per test |
| `process.env` | Set and restore per test, or pass config in |
| Mocks and fake timers | Restore in `afterEach` (`mock.restoreAll()`) |
| Files, temp directories | A new temp directory per test |
| Ports | Port 0 (Topic 05) |
| Time | A fake or injected clock (Topic 02) |
| The database | Rollback, per-worker databases, unique data (Topic 04) |

## In production

- Tests run in random order and in parallel by default, so dependencies show up at once.
- Each test builds its data with factories. No shared mutable fixtures.
- Unique IDs and emails everywhere tests share infrastructure.
- Random test data is seeded, and the seed is printed on failure.
- A test that fails "only sometimes" is investigated as a data problem first.

## Common mistakes

- One shared object or row that tests change.
- Giant fixture files used by every test.
- Counters as "unique" IDs across parallel workers.
- Random values in fields the test depends on.
- Forgetting to restore environment variables, mocks and singletons.
- Tests that only pass in the order they are written.

## Advantages and disadvantages

**Advantages**

- Tests can run in any order and in parallel: faster suites, no mystery failures.
- Factories keep tests short, readable and easy to update.
- Unique data makes tests safe on shared environments.

**Disadvantages**

- Each test pays for creating its own data.
- Factories need care to keep defaults valid as the model grows.

## When to use it, and when not

**Use it when**

- Always. Isolation is a property of every good test.

**Avoid it when**

- Static reference data that nothing writes: share it, read-only.

## Interview questions

**Why do tests pass alone and fail together?** They share state: a fixture object, rows in the database, a global variable, an environment variable or a mock that was not restored. The result depends on which tests ran first. Give each test its own data and reset shared state.

**What is a test data factory?** A function that builds a valid object (or database row) with sensible defaults and lets each test override only the fields that matter, so tests stay short and a model change is fixed in one place.

## Exercises

1. Why does `user<i>@shop.io` fail exactly 150 of 200 inserts?
2. A test uses a random name from a list that includes `O'Neil`, and sometimes fails. What does that tell you?

<details><summary>Answers</summary>

1. All four workers generate the same 50 emails. The first worker to insert each email wins, and the other three fail: 3 × 50 = 150.
2. Probably a real bug in quoting or escaping (an SQL or HTML injection risk). Randomness found it by chance. Write an explicit test for names with apostrophes, and fix the code.
</details>

## Summary

Tests must not depend on each other's data. In the script, one shared fixture broke all 200 random orders, while a factory per test broke none. Factories with defaults keep tests short: a new required field meant editing 30 literal tests, or one factory. Parallel workers need unique data: a fixed email failed 199 of 200 inserts, a per-worker counter 150, and worker IDs or UUIDs none. Set explicitly every field a test depends on: a random age made a test fail about 11% of the time. Reset all other shared state: environment variables, mocks, singletons, files.

## Quiz

1. What is wrong with a shared mutable fixture?
2. What does a factory give you?
3. Why is a counter not enough for unique emails in parallel tests?
4. When is random test data fine?
5. Name four kinds of shared state besides database rows.

<details><summary>Quiz answers</summary>

1. Tests that change it affect the tests after them, so results depend on order.
2. Valid defaults, overrides for what matters, one place to update when the model changes.
3. Each worker starts its own counter, so the values repeat across workers.
4. When the test does not depend on the random fields, and the generator is seeded so failures can be replayed.
5. Global variables and singletons, environment variables, mocks and timers, files, ports, the clock.

</details>

## Runnable code

- [code/test-data.ts](code/test-data.ts): A shared fixture against a factory over 200 random orders, a new required field with literals against a factory, four real worker threads inserting into one SQLite file with four email schemes, and a test that depends on a random age

---

← [End-to-End Tests](../07-end-to-end-tests/) · [Property-Based Testing](../09-property-based-testing/) →
