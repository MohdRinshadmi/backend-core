# Topic 07 — End-to-End Tests

> Run the whole system the way a user does, from the first request to the last email. Very valuable for a few critical journeys, and very expensive if they are flaky or if there are too many.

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

Every part of the fire system can be checked on its own: alarms, sprinklers, doors, signs. But once or twice a year, the whole building does a drill: alarm rings, everyone walks out, someone counts heads. It finds problems no part check finds: a blocked door, a team that did not hear the alarm.

You do not run a drill every hour, and you do not judge it by the clock alone: you wait until everyone is out, then count.

## The problem

Unit, integration, API and contract tests check the pieces. Something can still break in between: a queue that is not connected in this environment, a config that differs, a worker that never starts, a migration that was not run. End-to-end tests run complete user journeys through the deployed system.

But end-to-end tests are the slowest and flakiest tests you have (Topic 01). Done badly, they become a suite nobody trusts.

## Waiting for asynchronous work

Real systems do work later: workers, queues, emails, webhooks. The test must wait. From the script, a real API with a worker that confirms orders after 30–150 ms (sometimes 200–500 ms), and 100 journeys run 20 at a time:

| How the test waits | Failed | Reasons | Avg test time |
|---|---|---|---|
| `sleep(100)` | **about 25** | about 23 "not confirmed yet", 2 real bugs | about 270 ms |
| `sleep(600)` | 1 | 1 real bug | about 670 ms |
| **Poll every 25 ms, up to 3 s** | 4 | 4 real bugs | **about 200 ms** |

- A short sleep fails whenever the system is a bit slow, and how often depends on how busy the machine is. That is the classic flaky test.
- A long sleep passes, but every test pays the worst case every time.
- **Polling for the condition, with a timeout,** is both faster and reliable: it waits exactly as long as needed. It also finds the real bugs, since the remaining failures are all "email sent twice".

```ts
async function eventually<T>(check: () => Promise<T | undefined>, timeoutMs = 5000, everyMs = 50): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await check();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`condition not met in ${timeoutMs} ms`);
    await new Promise((r) => setTimeout(r, everyMs));
  }
}
await eventually(async () => (await getOrder(id)).status === "confirmed" || undefined);
```

Browser tools build this in: Playwright's `expect(locator).toHaveText(...)` retries until it passes or times out. Never use fixed sleeps.

## Test data

From the script, the same 100 journeys, all using one shared test account:

| Data | Failed |
|---|---|
| A new customer per journey | 4 (the real bug) |
| **One shared test account** | **100**: "user has other orders" |

End-to-end tests usually run in parallel against one environment. Each test creates **its own data**: a unique user, tenant or email (`e2e-${uuid}@test`). Shared accounts make tests depend on each other and fail at random (Topic 08).

## Retries hide bugs

From the script, 200 journeys against a system that emails twice for 3% of orders:

| Suite setting | Red tests |
|---|---|
| No retries | 5, each pointing at the bug |
| **2 automatic retries** | **0**. The suite is green and the bug ships |

Automatic retries turn a 3% bug into a 0.003% failure: invisible. Some retry is acceptable for genuine infrastructure noise, but:

- **Record every retry** and report tests that needed one. A test that passes on retry is flaky, and flaky means either the test or the product has a problem.
- **Quarantine** flaky tests (move them out of the blocking suite), fix them within days, and track the list.
- Treat "flaky" as a possible **product bug** first: races, duplicates and timeouts in tests are often races, duplicates and timeouts in production.

## What to cover end to end

Only the journeys whose failure would be a disaster, usually 5 to 20:

- Sign up, log in, reset password.
- Search, add to cart, pay, get a confirmation.
- The main thing your product does.

Everything else (each validation rule, each error case) belongs lower down, where it is fast and precise.

## Where they run

| When | What |
|---|---|
| Pull request | Against an ephemeral environment (Compose in CI, or a preview environment per PR), if it is fast enough |
| After each deploy | **Smoke tests**: a few journeys against the real environment, with test accounts. A failure rolls back (Module 11 Topic 09) |
| Continuously | **Synthetic monitoring**: the same journeys every few minutes against production, alerting on failure (Module 12 Topic 09) |

## Making failures debuggable

An end-to-end failure says "checkout broke". Make it say more:

- Put a **trace ID** on every request the test sends, and print it on failure (Module 12 Topic 07). Then you can open the trace and the logs.
- Save screenshots, videos and traces for browser tests (Playwright trace viewer).
- Name the step that failed: "order not confirmed after 3 s", not "expected true".

## In production

- A small, curated end-to-end suite of critical journeys, owned by the teams.
- Polling with timeouts everywhere, never sleeps.
- Unique data per test, cleaned up or left in throwaway environments.
- Retries recorded, flaky tests quarantined and fixed, never silently retried.
- The same journeys as smoke tests after deploy and as synthetic checks in production.

## Common mistakes

- Hundreds of end-to-end tests covering what unit tests should cover.
- `sleep(2000)` to "wait for the worker".
- Shared test accounts and fixed data.
- Automatic retries with nobody looking at what was retried.
- A long-lived shared staging environment that is always half broken.
- Failures that say nothing more than "timeout".

## Advantages and disadvantages

**Advantages**

- The only tests that check the whole system as deployed: wiring, config, infrastructure.
- They give confidence for the journeys that matter most.
- They double as smoke tests and synthetic monitoring.

**Disadvantages**

- Slow, flaky, expensive to keep working.
- Failures are hard to locate.
- They need an environment and test data management.

## When to use it, and when not

**Use it when**

- A critical journey crosses many components, especially with asynchronous steps.

**Avoid it when**

- A lower-level test can catch the same bug. That is almost always the case for rules, validation and error handling.

## Interview questions

**How do you make end-to-end tests less flaky?** Poll for conditions with timeouts instead of sleeping, create unique data per test, run against fresh or isolated environments, control external dependencies, keep the suite small, record retries and quarantine flaky tests, and make failures debuggable with trace IDs.

**Why are automatic retries dangerous?** They hide flakiness, and flakiness often comes from real product races or intermittent bugs. In the script, two retries turned a 3% duplicate-email bug into a green suite.

## Exercises

1. Why did `sleep(100)` fail about a quarter of the time when most jobs take under 150 ms?
2. Why does polling finish faster on average than `sleep(600)` while never timing out?

<details><summary>Answers</summary>

1. Many jobs take 100–150 ms, some take 200–500 ms, and requests under load add more time. Any job slower than the sleep fails the test.
2. Polling stops as soon as the order is confirmed, after about the real latency. The long sleep always waits 600 ms.
</details>

## Summary

End-to-end tests run complete journeys through the deployed system. Keep them few, for the critical journeys only. Wait by polling with a timeout: in the script, `sleep(100)` failed about a quarter of the journeys, `sleep(600)` passed but took about 670 ms, and polling passed in about 200 ms, leaving only the real bug. Give each test its own data: one shared account failed all 100 journeys. Do not hide failures with retries: two retries turned a 3% duplicate-email bug into a green suite. Run the same journeys as smoke tests after deploy and as synthetic checks in production.

## Quiz

1. What should replace fixed sleeps in end-to-end tests?
2. Why must each test create its own data?
3. What is wrong with automatic retries?
4. How many end-to-end tests should a service have?
5. What are smoke tests and synthetic monitoring?

<details><summary>Quiz answers</summary>

1. Polling for the expected condition, with a timeout.
2. Tests run in parallel and in any order. Shared data makes their results depend on each other.
3. They hide flaky tests and the real intermittent bugs behind them.
4. A handful, for the critical journeys only.
5. Smoke tests run a few journeys right after a deploy. Synthetic monitoring runs them continuously against production and alerts on failure.

</details>

## Runnable code

- [code/e2e.ts](code/e2e.ts): A real API with an asynchronous worker: fixed sleeps against polling, a shared test account against unique data, and automatic retries hiding a 3% duplicate-email bug

---

← [Contract Tests](../06-contract-tests/) · [Test Data and Isolation](../08-test-data-and-isolation/) →
