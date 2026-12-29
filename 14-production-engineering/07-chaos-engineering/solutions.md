# Chaos Engineering — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Every request eventually succeeds, but 10% of them wait 800 ms. The hypothesis is about latency too, and p99 lands on one of those slow requests.

**2.** After 40 requests the runner checks the error rate. 10% of requests fail, which exceeds 5%, so it aborts as soon as the threshold is checked.

**3.** The 150 ms timeout cuts the wait short, so the slowest requests take the timeout plus the checkout's own work.

## B. Build

**4.** The naive checkout throws on `r.json()` and returns 500. The resilient one catches it and renders without recommendations. Validate responses at boundaries (Module 08, Topic 09).

**5.** It holds on latency, but every request waits 150 ms for nothing. A circuit breaker (Module 07, Topic 10) stops calling after repeated failures and returns the fallback immediately.

**6.** Keep the last 50 latencies in a ring buffer and abort if their p99 exceeds 1,000 ms.

**7.** Steady state: error rate, p99, orders/min. Hypothesis: no visible change. Blast radius: one pod in one cell. Abort: errors above 1% or p99 above the SLO. Check: readiness, connection draining, autoscaler reaction, startup time.

## C. Reason

**8.** Start where it is safe: fault injection in tests, then staging, then game days on non-critical services, sharing results. Show that controlled experiments are less risky than unplanned failures.

**9.** The experiment just measured the risk. Make the cost visible (what happens in a real failure), prioritise the fix, and rerun the experiment after.

**10.** Yes, in a limited form: fault-injection tests against a staging environment or containers (Toxiproxy, Testcontainers) catch regressions in timeouts and fallbacks on every change.
