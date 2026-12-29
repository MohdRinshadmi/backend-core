# Topic 04 — Integration Tests

> Test your code together with the real database, queue or file system it depends on. This is where the SQL, the constraints and the transactions are finally checked.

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

**Checking that the plug fits the socket.**

You can test a lamp on its own (unit test) and a socket on its own, but the real question is whether this plug goes into that socket and the lamp lights up. You only learn that by plugging it in. And if ten electricians test lamps on the same socket strip at the same time without unplugging, every result is wrong.

## The problem

Unit tests with doubles check your logic against your **assumptions** about the database (Topic 03). Integration tests check the assumptions:

- Is the SQL correct? Do the indexes, constraints and collations behave as expected?
- Are transactions really atomic?
- Do the migrations run?
- Does the code handle real errors: unique violations, deadlocks, timeouts?

## Bugs only the real database shows

From the script, four tests against a real SQLite database, run on a first version of the code and on the fixed version:

| Test | First version | Fixed | The bug |
|---|---|---|---|
| Search "100%" finds only "100% cotton tee" | **FAIL** | pass | `%` in user input is a LIKE wildcard: it also matched "100 pens" |
| Search "T_" finds only "T_shirt" | **FAIL** | pass | `_` matches any character: "Tshirt XL" too |
| An order for a missing customer is refused | **FAIL** | pass | SQLite starts with foreign keys **off**. Fix: `PRAGMA foreign_keys = ON` |
| A failed transfer changes nothing | **FAIL** | pass | No transaction: the credit was saved, the debit failed its `CHECK` |

All four would pass with a fake or a mock, because the fake does what its author thought SQL does. Fixes: escape LIKE input (`ESCAPE '\'`), turn on foreign keys at connect time, wrap multi-step changes in a transaction.

## Keeping tests apart

Integration tests share something real: a database. If one test leaves rows behind, the next one sees them. From the script, the same 200 tests, each creating a customer with the same email and counting orders, run in random order:

| Isolation | Failed | Time |
|---|---|---|
| Shared database, no cleanup | **199** | 94 ms |
| Delete all rows after each test | 0 | 517 ms |
| **Transaction rolled back after each test** | 0 | **92 ms** |
| New database and migrations per test | 0 | 1,530 ms |
| Copy of a migrated template per test | 0 | 1,587 ms |

- **Rollback per test** is the fastest safe option: begin a transaction before the test, roll it back after. Nothing is ever written for good. The limit: the code under test must use the same connection, and it cannot test its own commits or anything across connections.
- **Delete or truncate** works with any code but costs time and needs the right table order.
- **A fresh database per test** is the strongest isolation and the slowest. Copying a template saves the migration time when there are many migrations. Here they are small, so the cost is mostly creating files. In PostgreSQL, `CREATE DATABASE test_7 TEMPLATE app_template` is fast.
- **Unique data per test** (random emails, a tenant per test) lets tests run in parallel on one database without cleanup, and is a good habit anyway (Topic 08).

Run tests in **random order** (the script does). It finds hidden dependencies between tests early.

## Real infrastructure in tests

| Need | How |
|---|---|
| PostgreSQL, MySQL, Redis, Kafka | **Testcontainers**: starts a real container per test run from the test code |
| Same, in CI without Docker-in-Docker | CI service containers (`services:` in GitHub Actions) |
| SQLite | In memory, or a temp file |
| S3 | MinIO or LocalStack in a container |
| A third-party HTTP API | A local stub server or recorded responses (Topic 05), plus contract tests (Topic 06) |

Use the **same database engine and major version as production**. SQLite in tests and PostgreSQL in production hides exactly the differences that bite: types, locking, collations, JSON, `ON CONFLICT` behavior.

```ts
import { PostgreSqlContainer } from "@testcontainers/postgresql";
const pg = await new PostgreSqlContainer("postgres:17").start();   // once per test file or run
process.env.DATABASE_URL = pg.getConnectionUri();
await runMigrations();
// ... tests, each in a transaction that is rolled back
await pg.stop();
```

## Speed tips

- Start containers **once per run**, not per test. Run migrations once.
- Turn off durability in test databases: `synchronous = OFF` for SQLite, `fsync = off` for a throwaway PostgreSQL. In the script, this took the "new database per test" case from 57 s to 1.5 s on Windows.
- Run test files in parallel, each with its own schema or database.
- Seed only what each test needs, with factories (Topic 08).

## In production

- Every repository, query and migration has integration tests against the production engine.
- Migrations are tested from an empty database and from the last release's schema.
- Tests run in random order, in parallel, with isolated data.
- Error paths are tested on purpose: unique violations, foreign key errors, lock timeouts.

## Common mistakes

- Mocking the database in repository tests.
- SQLite in tests, PostgreSQL in production.
- Tests that depend on rows left by earlier tests.
- A shared, long-lived test database that slowly fills with junk.
- Starting a container per test.
- Forgetting connection-level settings (foreign keys, time zone, isolation level) that production sets.

## Advantages and disadvantages

**Advantages**

- They check the assumptions every unit test relies on.
- They find the bugs that actually reach production: SQL, constraints, transactions, configuration.
- With rollback per test, they can be nearly as fast as unit tests.

**Disadvantages**

- Slower than unit tests, and they need infrastructure.
- Isolation takes care: shared state causes flaky tests.

## When to use it, and when not

**Use it when**

- Code talks to a database, queue, cache or file system you control: repositories, migrations, consumers.

**Avoid it when**

- Pure logic: a unit test is faster and more precise.

## Interview questions

**How do you isolate integration tests that share a database?** Wrap each test in a transaction and roll it back, or truncate tables between tests, or give each test or worker its own database or schema, often from a migrated template. Use unique data per test so tests can run in parallel, and run in random order to catch hidden dependencies.

**Why not use SQLite or an in-memory database in tests when production uses PostgreSQL?** The engines differ in types, collations, locking, constraints and SQL features. Tests would pass on behavior production does not have. Run the same engine and version, for example with Testcontainers.

## Exercises

1. Why did "search 100%" return two products in the first version?
2. When does rollback-per-test not work?

<details><summary>Answers</summary>

1. `%` in a LIKE pattern means "anything". The pattern `%100%%` matches any name containing "100".
2. When the code opens its own connections or commits itself, uses several connections or processes, or when the test needs to check behavior across transactions.
</details>

## Summary

Integration tests run your code with real infrastructure and check what doubles only assume. In the script, four tests against real SQLite failed on a first version: LIKE wildcards in user input, foreign keys left off, and a transfer without a transaction. Isolate tests that share a database: with no cleanup, 199 of 200 tests failed. A transaction rolled back after each test was the fastest safe option at 92 ms for 200 tests. Use the production engine and version, start infrastructure once per run, and turn off durability in test databases.

## Quiz

1. Name three kinds of bugs only an integration test finds.
2. What are four ways to isolate tests on one database?
3. Why run tests in random order?
4. What does Testcontainers do?
5. Why turn off fsync in a test database?

<details><summary>Quiz answers</summary>

1. Wrong SQL (wildcards, joins), constraints and collations, missing transactions, failing migrations, connection settings.
2. Transaction rollback, truncate or delete, a database per test or worker (from a template), unique data per test.
3. To expose tests that depend on what other tests left behind.
4. It starts real infrastructure (databases, brokers) in containers from test code, and removes them afterwards.
5. Tests need no durability, and waiting for the disk makes them many times slower.

</details>

## Runnable code

- [code/integration.ts](code/integration.ts): Four tests against real SQLite that find LIKE wildcard, foreign key and transaction bugs, and 200 tests run in random order with five isolation strategies, timed

---

← [Test Doubles](../03-test-doubles/) · [API Tests](../05-api-tests/) →
