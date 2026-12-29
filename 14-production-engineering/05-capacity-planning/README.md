# Topic 05 — Capacity Planning

> Capacity planning is answering three questions with numbers: how much can one instance really do, how much headroom do we need, and when will we run out. Guessing any of them is how a busy Monday becomes an outage.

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

**A motorway.**

At 50% full, traffic flows at the speed limit. At 80%, it slows. At 95%, one driver braking makes a jam that lasts an hour. And the motorway must still carry traffic when one lane is closed for an accident. Road planners also know that building a new lane takes years, so they decide today based on the traffic of the next decade.

## The three questions

1. **Capacity per unit**: how many requests per second can one instance (or database, or queue consumer) handle *while meeting the latency target*? Measured, not guessed.
2. **Headroom**: how far below that limit must we run, to absorb spikes and failures?
3. **Forecast**: when will demand exceed what we have, and how long does it take to get more?

Autoscaling (Module 11, Topic 06) answers part of question 2 for stateless services, minute by minute. Capacity planning covers what autoscaling cannot: databases, quotas, reserved capacity, budgets, and the maximum the autoscaler may scale to.

## 1. Measure what one instance can do

Run a **load test** against one instance, raise concurrency step by step, and record throughput and p99 latency at each step (Module 07, Topic 01). From the script, a real HTTP server doing 2 ms of CPU work per request:

| Concurrency | Requests/s | p99 |
|---|---|---|
| 1 | about 270 | about 7 ms |
| 4 | about 290 | about 26 ms |
| 8 | about 330 | about 44 ms |
| 32 | about 350 | about **150 ms** |

Throughput hardly grows after a few concurrent requests, but p99 keeps rising: past this point, more load only adds queueing. The useful capacity is **the highest throughput where p99 is still within the target**, not the maximum throughput. If the target is p99 < 50 ms, this instance's capacity is about 330 requests per second, not 370.

Load testing rules:

- Use production-like hardware, data size and request mix (a cache hit rate of 100% in a test is a lie).
- Find what saturates first: CPU, the event loop, memory, the connection pool, a downstream service. That is the real limit.
- Repeat after big changes. Capacity is a property of each release.

Tools: k6, Gatling, Locust, wrk, autocannon.

## 2. Why you cannot run at 100%

Requests do not arrive evenly. From the script, a server with an average of 10 ms per request and random arrivals (a simulated M/M/1 queue):

| Utilisation | Mean latency | p99 latency |
|---|---|---|
| 50% | 20 ms | 92 ms |
| 70% | 33 ms | 150 ms |
| 80% | 50 ms | 236 ms |
| 90% | 95 ms | 452 ms |
| 95% | 194 ms | **835 ms** |

Mean latency follows `service time / (1 − utilisation)`: it doubles from 50% to 75%, and doubles again from 90% to 95%. The last few percent of utilisation are paid for in latency. This is why targets are around 60 to 70% CPU for latency-sensitive services, and higher for batch work where waiting does not matter.

## 3. Headroom for failures

Capacity must cover peak load **while something is broken**: a zone down, a rollout in progress (Topic 03), a node draining.

From the script: peak 6,000 requests per second, one instance handles 100 within the latency target, three zones. One zone fails at peak:

| Plan | Instances | After losing a zone | Over capacity |
|---|---|---|---|
| Just enough for peak | 60 | 40 | **2,000 req/s** |
| Survive losing 1 of 3 zones | 90 | 60 | 0 |

With N zones, each zone must be able to carry `1 / (N − 1)` of peak, so total capacity is `N / (N − 1)` × peak: 1.5× with 3 zones, 1.33× with 4. Autoscaling helps, but new capacity arrives in minutes (Topic 03), and during a zone outage every customer of the cloud is scaling at the same time.

Headroom also covers:

- **Spikes**: a marketing email, a retry storm, a viral post. Know your peak-to-average ratio.
- **Growth until the next review**.
- **Dependencies**: the database must handle the load of *all* instances, plus surge.

## 4. Forecast and lead time

Some capacity takes time to get: a bigger database, a new shard, a quota increase from the cloud provider, hardware in your own data centre. **Lead time** decides when you must act.

From the script, 18 months of monthly peaks, growing about 6% per month with noise. The database tops out at 9,000 requests per second, and an upgrade takes 3 months:

| Forecast | Runs out in month | Start the upgrade by |
|---|---|---|
| Exponential fit (5.8% per month) | 27 | month **24**, 6 months from now |
| Straight line | 38 | 11 months too late |

Growth is usually a percentage, so fit an exponential (a straight line on a log scale). A straight line through compound growth looks fine for a while and then misses badly. Also plan for known events: launches, sales, seasonal peaks (Black Friday, tax deadlines, the start of a semester).

## Units and the whole chain

Plan in a unit the business understands, then translate:

- "Each active user makes 40 requests a day, with a peak hour of 12%."
- "Each order writes 6 rows and 2 messages."

Then check **every** link: load balancers, app instances, database connections and IOPS, cache memory, queue throughput, third-party rate limits, cloud quotas (instances per region, IP addresses). The first one to run out is your capacity.

## Cost

Headroom costs money. Ways to keep it reasonable:

- Right-size: measured capacity, not guesses. Many fleets run at 15% CPU.
- Autoscale the stateless tier, plan the stateful tier.
- Reserved or committed capacity for the baseline, on-demand for peaks, spot for interruptible batch work.
- Review quarterly: forecast against reality, and adjust.

## In production

- Each service knows its capacity per instance from load tests, and the resource that saturates first.
- Target utilisation is chosen from the latency target, not "as high as possible".
- Capacity survives the loss of one zone at peak.
- Forecasts are reviewed regularly, with lead times for everything that is slow to get, and dashboards show "months until full" for each limit.
- Quotas and third-party limits are tracked like any other resource.

## Common mistakes

- Capacity guessed from CPU at average load.
- Load tests with unrealistic data (empty database, 100% cache hits).
- Running at 90% to save money, and paying in latency.
- No headroom for a zone failure or a deploy.
- Straight-line forecasts for compound growth.
- Forgetting the slowest link: the database, a quota, a partner API.

## Advantages and disadvantages

**Advantages**

- Peaks and failures are absorbed instead of turning into outages.
- Slow upgrades start in time.
- Spend is justified with numbers.

**Disadvantages**

- Load testing and forecasting take regular effort.
- Headroom is paid for when nothing is wrong.

## When to use it, and when not

**Use it when**

- Always for stateful systems and anything with a long lead time.
- Before launches, sales and seasonal peaks.

**Avoid it when**

- Detailed planning for tiny, fully autoscaled services with no stateful dependency: set sensible autoscaling limits and move on.

## Interview questions

**Why do we not run servers at 95% CPU?** Requests arrive unevenly, so queueing grows sharply near full utilisation: mean waiting time scales with 1 / (1 − utilisation). At 95%, latency is about ten times what it is at 50%, and any spike causes timeouts.

**How much capacity do you need to survive losing one of three zones?** Each zone must carry half of peak, so 1.5 times peak in total, spread evenly over three zones.

## Exercises

1. One instance meets the latency target up to 200 requests per second. Peak is 8,000. You have 4 zones. How many instances?
2. Mean service time is 20 ms. What is the mean latency at 80% utilisation in the simple queue model?

<details><summary>Answers</summary>

1. 8,000 / 200 = 40 for peak. To survive a zone: 40 × 4/3 ≈ 53.3, round up to a multiple of 4: 56 (14 per zone).
2. 20 / (1 − 0.8) = 100 ms.
</details>

## Summary

Measure capacity per instance with load tests: in the script, throughput of one event loop flattened near 350 requests per second while p99 rose from 7 to 150 ms, so the usable capacity is where p99 still meets the target. Do not run near 100%: mean latency follows service time / (1 − utilisation), and p99 went from 92 ms at 50% to 835 ms at 95%. Keep headroom for failures: a fleet just big enough for peak was 2,000 requests per second short when one of three zones died, 1.5× peak was not. Forecast with compound growth and start slow upgrades one lead time before you run out: a straight line was 11 months late.

## Quiz

1. What are the three questions of capacity planning?
2. What is the capacity of an instance?
3. What happens to latency as utilisation approaches 100%?
4. How much total capacity do you need with N zones to survive losing one?
5. Why fit growth on a log scale?

<details><summary>Quiz answers</summary>

1. Capacity per unit, headroom, forecast (with lead time).
2. The highest throughput at which it still meets its latency target.
3. It grows as 1 / (1 − utilisation): sharply near the top.
4. N / (N − 1) times peak.
5. Growth is usually a percentage per period, so it is exponential, and a straight line underestimates the future.

</details>

## Runnable code

- [code/capacity.ts](code/capacity.ts): A load test of a real server with rising concurrency, a simulated queue at five utilisations, headroom for losing a zone, and an exponential against a linear forecast

---

← [Blast Radius](../04-blast-radius/) · [Disaster Recovery](../06-disaster-recovery/) →
