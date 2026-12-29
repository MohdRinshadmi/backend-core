# Test Doubles — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Validation fails first and `signup` returns before touching any dependency. If the code did use the store, the test would crash, which is a useful signal too.

**2.** SQLite compares text case-sensitively with `=` and in `UNIQUE` by default. `Ann@Shop.io` is not found when looking for `ann@shop.io`, and both inserts succeed.

**3.** After the clock jumps, the timer's promise resolves, but the code after `await` runs in later microtasks and the retry schedules the next timer. Waiting for `setImmediate` lets all of that happen before the next tick.

## B. Build

**4.** A mailer whose `send` throws. Product decision: usually the user should still be created and the email retried later (an outbox or job queue, Module 06 Topic 08). The test then checks that the user exists and a retry job was queued, and today's code fails that test.

**5.** Yes: use `e` instead of `e.toLowerCase()`. The suite fails for the mock exactly as for SQLite. The shared suite measures the truth, not the double.

**6.** `chargeContract(make)` checks that the same key twice charges once, that a negative amount is rejected, and that a refund restores the balance. Run it with the fake and with a sandbox client of the real provider.

**7.** `const r = mock.method(Math, "random", () => 0.42)` ... `r.mock.restore()` (or `mock.restoreAll()` in `afterEach`).

## C. Reason

**8.** The code under test does too much, or the test should be an integration test with real collaborators. Split the code or move the test up a level.

**9.** In unit tests of your logic, double your own adapter (a `PaymentsClient` interface), not the raw HTTP client. Test the adapter itself against recorded responses or the provider's sandbox, and keep contract tests for the API's shape.

**10.** A fake, checked by the same suite as the real repository. It behaves like a store, so tests read naturally and do not break when queries change.
