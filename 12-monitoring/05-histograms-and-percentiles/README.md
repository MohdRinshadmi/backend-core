# Topic 05 — Histograms and Percentiles

> "The average response time is 125 ms" describes no request that ever happened. Latency is a distribution, and the users who leave are in its tail.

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

**Waiting times at a doctor's surgery.**

"The average wait is 20 minutes." But most patients wait 5 minutes, and every few days somebody waits two hours because an emergency came in. Nobody waits 20 minutes. The average hides both groups (**average vs percentiles**).

Four surgeries in a town each report their "worst 1% wait". Averaging the four numbers does not give the town's worst 1% (**percentiles cannot be averaged**). But if each surgery reports how many patients waited under 10, 30, 60 and 120 minutes, the town can add the counts and compute its own (**mergeable histograms**).

A patient who needs a blood test, an X-ray and a scan, all on the same morning, waits for the slowest of the three (**fan-out**).

And an inspector who joins the queue only after the previous patient has left will never notice that the queue stood still for an hour (**coordinated omission**).

## Averages hide the tail

From the script, 97% of requests take 40 to 80 ms, and 3% take 1.5 to 3 s:

| Average | p50 | p90 | p99 | Max |
|---|---|---|---|---|
| 125 ms | 61 ms | 77 ms | **2,523 ms** | 2,998 ms |

The average is twice the median and a twentieth of the p99. It describes neither the normal case nor the bad one.

**Percentiles**: p99 = 2,523 ms means 99% of requests were at most that fast, and 1% slower. p50 is the median.

Why care about 1%? Because it is not 1% of users:

- A user who loads 50 pages a day hits the p99 about once every two days.
- A page that calls several backends hits a slow one far more often (below).
- The slowest requests often belong to your best customers: the largest carts, the most data.

Use p50 for "normal", p95 or p99 for "bad", and the max to find outliers.

## Percentiles cannot be averaged

From the script, four pods, and pod D has long GC pauses:

| | p99 |
|---|---|
| Pods A, B, C | 80, 80, 79 ms |
| Pod D | 1,167 ms |
| **Average of the four p99s** | 351 ms: wrong |
| True p99 of all requests | **1,065 ms** |
| From merged histograms | 1,130 ms |

A percentile throws away the information needed to combine it. The same applies over time: the average of sixty one-minute p99s is not the p99 of the hour.

## Histograms: buckets that can be added

A histogram does not store each value. It counts how many fell **at most** each boundary (cumulative buckets), plus the sum and the count:

```
http_request_duration_seconds_bucket{le="0.05"}   812
http_request_duration_seconds_bucket{le="0.1"}    980
http_request_duration_seconds_bucket{le="0.25"}   993
http_request_duration_seconds_bucket{le="+Inf"}  1000
http_request_duration_seconds_sum                 61.4
http_request_duration_seconds_count             1000
```

Buckets from many pods and many minutes can simply be **added**. Then a percentile is estimated from the merged counts:

```promql
histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))
```

`sum by (le)` merges all pods (keep `le`, drop the rest). Add `route` to `by` for a p99 per route.

## How the estimate works, and where it is wrong

`histogram_quantile` finds the bucket in which the requested rank falls, and assumes the values are spread evenly inside it. The result can only be as precise as the bucket is narrow. From the script, the true p95 is 309 ms:

| Buckets | Estimated p95 |
|---|---|
| Coarse: 0.1, 0.5, 1, 2.5 | 456 ms |
| Around the real range: 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 1 | 319 ms |

Choose buckets for **your** latencies: dense where requests usually are, plus a few for the tail. The defaults of client libraries are rarely right.

And put a **boundary exactly at your SLO threshold** (Topic 09). Then "what share was faster than 300 ms?" is not an estimate but exact: in the script, 93.85% both ways.

```promql
sum(rate(http_request_duration_seconds_bucket{le="0.3"}[5m])) / sum(rate(http_request_duration_seconds_count[5m]))
```

**Native histograms** (Prometheus 2.40+, also in OpenTelemetry as exponential histograms) choose fine, exponential buckets automatically and remove most of this work.

**Summaries** compute exact quantiles in each process, but cannot be merged across pods. Prefer histograms.

## Fan-out multiplies the tail

A page calls 20 backends in parallel and waits for all of them. It is as slow as the slowest. From the script:

| | |
|---|---|
| Pages slower than the backends' p99 | **17.3%** |
| 1 − 0.99²⁰ | 18.2% |

A backend that is slow for 1% of calls makes almost every fifth page slow. At scale, a service's p99 or p99.9 is its callers' median. That is why big systems watch high percentiles, and why tricks like hedged requests (send a second request if the first is slow) exist.

## Load tests that lie

From the script, the service freezes for 2 seconds in a 10-second test:

| Measured by | p99 |
|---|---|
| A tester that sends the next request only after the previous answer | **10 ms** (802 requests) |
| Latency from the time each request *should* have been sent | 1,910 ms |

The closed-loop tester sent nothing during the freeze, so it recorded one slow request instead of two hundred. This is **coordinated omission**: the measuring tool waits together with the system. Real users do not wait for each other.

Use load tools with a fixed arrival rate that measure from the planned send time (k6 with `constant-arrival-rate`, wrk2, Gatling), not tools that only run N clients in a loop.

## In production

- **Record durations as histograms** with buckets chosen for each service, including a boundary at the SLO.
- **Graph p50, p95, p99 together**, per route. A rising p99 with a flat p50 means a subgroup is suffering.
- **Never average percentiles**, across pods, regions or time. Merge histograms.
- **Look at the slow requests themselves** through exemplars and traces (Topics 07 and 08), not only at the number.
- **Measure at the user** as well: browser and app timings include networks that server metrics never see.

## Common mistakes

- Alerting or reporting on average latency.
- Averaging p99s of pods or minutes.
- Default buckets that put the whole interesting range into one bucket.
- No bucket at the SLO threshold.
- Summaries where histograms were needed.
- Closed-loop load tests that hide stalls.

## Advantages and disadvantages

**Advantages**

- Histograms describe the whole distribution at a fixed cost.
- They can be merged across pods, regions and time.
- Percentiles match what users feel better than averages.

**Disadvantages**

- Estimates are only as precise as the buckets.
- Buckets multiply the number of series (Topic 04).
- High percentiles need many requests to be stable.

## When to use it, and when not

**Use it when**

- Durations, sizes and anything else where the spread matters more than the middle.

**Avoid it when**

- Very low traffic: with 50 requests a minute, a per-minute p99 is just the slowest request. Use longer windows or look at single requests.

## Interview questions

**Why not use average latency?** It is pulled up by a few very slow requests and down by many fast ones, and describes neither. Percentiles describe how most users fare (p50) and how the unlucky ones fare (p99).

**How do you get a correct p99 across 20 pods?** Record histograms in each pod, add the bucket counts across pods, and estimate the quantile from the merged buckets with `histogram_quantile(0.99, sum by (le) (rate(..._bucket[5m])))`. Averaging the pods' p99s is wrong.

## Exercises

1. Pod A's p99 is 100 ms with 9,000 requests, pod B's is 1 s with 1,000 requests. Is the overall p99 near 190 ms (the weighted average)?
2. A page makes 10 sequential backend calls, each with a 1% chance of being slow. What share of pages has at least one slow call?

<details><summary>Answers</summary>

1. Not necessarily, and usually not. Percentiles cannot be combined from percentiles. If B's slow requests make up more than 1% of all, the overall p99 is near B's tail. You need the histograms.
2. 1 − 0.99¹⁰ ≈ 9.6%.
</details>

## Summary

Latency is a distribution: the average describes no request, so use p50 for the normal case and p95 or p99 for the tail. Percentiles cannot be averaged across pods or time. Histograms count observations in cumulative buckets that can be added, and `histogram_quantile` estimates percentiles from the merged buckets, as precisely as the buckets are narrow. Put a bucket boundary at the SLO threshold. Fan-out makes backend tails into user medians. Load tests must measure from the planned send time, or a stall disappears.

## Quiz

1. What does p99 = 300 ms mean?
2. Why can percentiles not be averaged?
3. What does `sum by (le)` do in a `histogram_quantile` query?
4. Why put a bucket boundary at the SLO threshold?
5. What is coordinated omission?

<details><summary>Quiz answers</summary>

1. 99% of requests took at most 300 ms, and 1% took longer.
2. A percentile keeps only one point of the distribution. Combining needs the counts behind it.
3. It adds the bucket counts of all series with the same boundary, merging pods and other labels.
4. Then the share of requests within the threshold is an exact count, not an interpolated estimate.
5. A measuring tool that waits for slow responses before sending more, so it records far fewer slow requests than real users would experience.

</details>

## Runnable code

- [code/percentiles.ts](code/percentiles.ts): An average that hides the tail, four pods whose p99s cannot be averaged but whose histograms can be merged, coarse and fitting buckets, fan-out to 20 backends, and a load test that misses a 2-second freeze

---

← [Metrics and Prometheus](../04-metrics-and-prometheus/) · [Dashboards](../06-dashboards/) →
