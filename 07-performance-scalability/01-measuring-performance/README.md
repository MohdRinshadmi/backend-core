# Topic 01 — Measuring Performance

> Measure first, then improve. Without numbers you are only guessing, and you usually guess wrong.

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
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

A **supermarket checkout**.

Latency is how long *you* stand there. Throughput is how many customers are served per hour.

"On average you wait three minutes" is no comfort to the person behind someone paying with coins for 25 minutes (**p99**).

If the cashier is busy half the time, you are served almost at once. If the cashier is busy 95% of the time, the queue goes round the shop, although work is done at the same speed (**utilisation**).

And a tester who only joins the queue when the last tester has left will report: "There is never a queue" (**coordinated omission**).

## Two numbers

- **Latency**: how long one request takes.
- **Throughput**: how many requests per second are completed.

They belong together. "Fast" means nothing without "at what load".

## Averages lie

Response times of ten requests: `10, 10, 11, 12, 12, 13, 14, 15, 16, 900` ms.

| Value | Result | What it says |
|---|---|---|
| Mean | 101 ms | A time that nobody experienced |
| p50 (median) | 12 ms | Half were faster |
| p90 | 16 ms | 9 of 10 were at most this slow |
| p99 | 900 ms | The worst 1% |

**Give percentiles: p50, p95, p99.** Slow requests often hit your best customers, because they have the most data.

Percentiles cannot be averaged. The mean of the p99 values of three servers is not the p99 of all. Add up the **histograms** and calculate from them.

## Many calls, one slow one

A page calls 100 services in parallel, and each is slow in 1% of cases. The chance that at least one is slow: `1 − 0.99¹⁰⁰ = 63%`. The rare case of a single service is the normal case for the page. This is **tail amplification**.

## Little's Law

```
requests in the system = throughput × latency
                   50  =   500/s    × 0.1 s
```

It holds for every stable system. With it you calculate pools: 500 requests/s that each hold a connection for 20 ms need `500 × 0.02 = 10` connections on average, plus a reserve.

## Utilisation and waiting

The busier a system is, the longer the queue. For a simple queue with one server:

```
response time = service time / (1 − utilisation)

50% → 2 ×     80% → 5 ×     90% → 10 ×     99% → 100 ×
```

This is why servers are planned for about 60 to 70% and not for 100%.

## Load tests

| Kind | Question |
|---|---|
| Load test | Are we fast enough at the expected load? |
| Stress test | Where does it break, and how? |
| Spike test | What happens if it suddenly becomes ten times as much? |
| Soak test | Does memory grow over eight hours? |

**Trap: coordinated omission.** Many tools wait for the answer before they send the next request. If the server hangs for 10 seconds, the tool sends nothing during that time, and counts *one* slow request instead of thousands. Real users do not wait for each other. Use a tool with a **fixed arrival rate** (k6 `constant-arrival-rate`, wrk2), and measure from the *planned* start.

## How to look for the cause

1. Set a goal: "p95 under 300 ms at 200 requests/s".
2. Measure where the time goes: a trace first, then a profile.
3. Change **one** thing, and measure again.
4. Stop when the goal is reached.

```bash
node --cpu-prof server.js          # writes .cpuprofile: open in Chrome DevTools
```

By **Amdahl's Law**, making a part that takes 5% of the time infinitely fast saves 5%. Begin with the largest part. In a typical backend that is the database.

## In production

- Measure the four golden signals: latency, traffic, errors, saturation.
- Measure successful and failed requests separately. Quick errors make the latency look good.
- Test with production-like amounts of data. With 100 rows, every query is fast.
- Watch from the user's side too. The network is not in your server's numbers.

## Common mistakes

- Reporting the mean.
- Load testing from a laptop, and measuring the laptop.
- Testing an empty cache, or only a warm one. Both matter.
- Optimising code that nobody has profiled.

## Advantages and disadvantages

**Advantages**

- You work on what really costs time.
- Improvements, and their opposite, can be proved.
- Limits are known before customers find them.

**Disadvantages**

- Realistic load tests cost time and a suitable environment.
- Measuring has a cost itself, and creates a lot of data.

## When to use it, and when not

**Use it when**

- Always: basic measurements from day one.
- Load tests before launches, campaigns and large changes.

**Avoid it when**

- Micro-optimising code that runs twice a day.

## Interview questions

**Why p99 and not the mean?** The mean hides the few very slow requests. p99 shows what 1 in 100 requests experiences, and with several requests per page that is many users.

**What does Little's Law say?** The average number of requests in the system is the arrival rate times the average time spent there. It is used to size pools.

## Exercises

1. 2,000 requests/s, 50 ms each. How many are being processed at once?
2. A service spends 70% of its time in the database, 20% waiting for another service and 10% in JavaScript. Somebody wants to rewrite it in Rust. What do you say?

<details><summary>Answers</summary>

1. 100.
2. Even infinitely fast code saves only 10%. Start with the queries.
</details>

## Summary

Measure latency as percentiles, always together with the load. Calculate with Little's Law, and plan reserves, as waiting grows steeply above 70% utilisation. Use load tests with a fixed arrival rate. Set a goal, find the largest part, change one thing, measure again.

## Quiz

1. Why is the mean a poor measure of latency?
2. What does p95 = 300 ms mean?
3. What is Little's Law?
4. What is coordinated omission?
5. May you average the p99 of several servers?

<details><summary>Quiz answers</summary>

1. A few very slow requests distort it, and it hides how bad they are.
2. 95% of the requests took at most 300 ms.
3. Number in the system = arrival rate × time in the system.
4. The test tool waits with a slow server and so leaves out the requests that would have been slow.
5. No. Add up their histograms and calculate from them.

</details>

## Runnable code

- [code/latency.ts](code/latency.ts): Percentiles against the mean, waiting under load, Little's Law, and why many load tests report numbers that are too good

---

← [Module index](../) · [The Event Loop](../02-event-loop/) →
