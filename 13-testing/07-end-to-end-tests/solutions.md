# End-to-End Tests — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Whether a job finishes within 100 ms depends on how fast the requests and timers run, which depends on how busy the machine is. That is why fixed sleeps are flaky.

**2.** Every journey adds an order to the same user, so by the time each one checks, the user has orders from the other journeys. The check "exactly one order" fails for all of them.

**3.** The bug happens in 3% of orders. A retry is a new order, with a 97% chance of not hitting the bug. Two retries both hitting it: 0.03 × 0.03 ≈ 0.1%.

## B. Build

**4.** Keep the last value and the start time. On timeout, throw `condition not met after 3000 ms, last status: pending`.

**5.** Keep a set of order IDs already emailed, and skip if present (in a real system, a unique constraint on the order ID in an outbox table).

**6.** Generate an ID per journey, send it as a header on each request, and include it in the failure message. The server would log it.

**7.** Wrap each journey: on failure, retry and record the name and attempt count. At the end, print the tests that passed only on retry.

## C. Reason

**8.** Find what each test checks that lower-level tests do not. Move rules, validation and error cases down. Keep 10–20 critical journeys. Run them in parallel with unique data. Delete duplicates.

**9.** A few, as smoke tests and synthetic monitoring, with dedicated test accounts and no real side effects (no real charges, no emails to real people).

**10.** Find out: look at the trace of the failed run. Weekly timeouts are often real: a slow query, a lock, a stuck worker that users also hit.
