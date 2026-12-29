# Topic 04 — Metrics and Prometheus

> A metric is a number with a name and a few labels, measured again and again. It is the cheapest way to know how a system is doing, as long as you count the right way and keep the labels few.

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

**The meters in a house.**

The electricity meter only counts up: 48,213 kWh. To know how much you use per day, read it twice and subtract (**counter** and **rate**). If an electrician replaces it, the new one starts at 0, and anyone who subtracts blindly gets nonsense (**counter reset**).

The thermometer goes up and down. Its value now is all that matters (**gauge**).

The meter reader comes by regularly and writes down what the meters show (**scrape**). Two readers can come on different days and both get the right consumption, because the meter keeps counting. If the meter reset itself every time somebody read it, each reader would see only part of it.

And if the house had one meter per light bulb, the reader would never finish (**cardinality**).

## What a metric is

A **time series** is a metric name, a set of labels, and a sequence of (time, value) samples:

```
http_requests_total{method="GET", route="/checkout", status="200"}   →   (14:00:00, 1027) (14:00:15, 1102) …
```

Every distinct combination of label values is its own series. Storage costs are per series and per sample, independent of how many requests the number summarizes. That is what makes metrics cheap (Topic 01).

## Four types

| Type | Behaves | Examples | Read it with |
|---|---|---|---|
| **Counter** | Only goes up (resets to 0 on restart) | Requests, errors, bytes sent | `rate()`, `increase()` |
| **Gauge** | Up and down | In-flight requests, queue length, memory, temperature | The value itself, `avg_over_time()` |
| **Histogram** | Counts observations in buckets, plus sum and count | Request duration, response size | `histogram_quantile()` (Topic 05) |
| **Summary** | Quantiles computed in the app | Rarely the right choice | Cannot be combined across instances |

Rule: **if you count events, use a counter.** Never a gauge that you reset.

## Pull: Prometheus scrapes

The app exposes its current values at `/metrics` in a simple text format. Prometheus fetches it every 15 or 30 seconds from every target it discovers (in Kubernetes, through pod annotations or a `ServiceMonitor`). From the script, over real HTTP:

```
# HELP http_requests_total Requests handled.
# TYPE http_requests_total counter
http_requests_total{method="GET",route="/products",status="200"} 677
http_requests_total{method="GET",route="/checkout",status="200"} 299
http_requests_total{method="GET",route="/checkout",status="500"} 10
http_requests_total{method="GET",route="/products",status="500"} 14
```

Pulling has a useful side effect: Prometheus knows when a target does not answer. `up == 0` is an alert in itself. Short batch jobs that end before a scrape push to a **Pushgateway**, and OpenTelemetry can push metrics too (Topic 08).

In Node, **prom-client** is the standard library:

```ts
import client from "prom-client";
client.collectDefaultMetrics();      // heap, GC, event loop lag, CPU, open handles

const duration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "Time to handle a request.",
  labelNames: ["method", "route", "status"],
  buckets: [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
});

app.use((req, res, next) => {
  const end = duration.startTimer();
  res.on("finish", () => end({ method: req.method, route: req.route?.path ?? "unmatched", status: res.statusCode }));
  next();
});
app.get("/metrics", async (_req, res) => res.type(client.register.contentType).send(await client.register.metrics()));
```

A histogram also gives you the request count (`_count`), so one histogram per endpoint covers rate, errors and duration.

## rate(): reading counters

A counter's raw value means little ("1,102 requests since the process started"). `rate(x[5m])` is the per-second increase over the last 5 minutes. It also handles **resets**: when a value drops, it assumes a restart.

From the script, 50 requests per second for 10 minutes, with a restart at minute 6:

| Method | Result |
|---|---|
| (last − first) / time | 20.0 per second: wrong |
| `rate()` | **48.8 per second** |

Slightly below 50, because the requests between the last scrape and the restart were never scraped. That is the small, accepted price of pulling.

Rules for counters in PromQL:

- **Always `rate()` first, then `sum()`**: `sum by (route) (rate(http_requests_total[5m]))`. Summing raw counters across pods breaks reset handling.
- The window should be at least **4 × the scrape interval** (`[1m]` with 15 s scrapes), or a missed scrape leaves too few samples.

## Why counters, not "reset on read"

A tempting design: count requests since the last scrape, report the number, reset to zero. From the script, two Prometheus servers scrape the same app for availability:

| 12,000 requests in 2 minutes | Server A sees | Server B sees |
|---|---|---|
| Gauge reset on read | 6,400 | 5,600 |
| Counter | 12,000 | 11,200 (scraped 7 s earlier) |

Each reader steals from the other. A missed or repeated scrape loses or doubles data. A counter is correct for any number of readers, at any time.

## PromQL in a few lines

```promql
sum by (route) (rate(http_requests_total[5m]))                       # requests per second per route
sum(rate(http_requests_total{status=~"5.."}[5m]))
  / sum(rate(http_requests_total[5m]))                                 # error ratio
histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))   # p99 (Topic 05)
max by (pod) (nodejs_eventloop_lag_seconds)                           # a gauge
increase(jobs_failed_total[1h])                                       # how many in the last hour
rate(http_requests_total[5m]) / rate(http_requests_total[5m] offset 1w)   # compared with last week
```

**Recording rules** compute expensive queries ahead of time and store the result as a new series, so dashboards and alerts stay fast.

## Cardinality: labels multiply

Every combination of label values is a series, and Prometheus keeps a few KB of memory for each active series. From the script, 100,000 requests:

| Labels | Series | Memory (about 3 KB each) |
|---|---|---|
| `{method, route, status}`, route as a template | **20** | 0.1 MB |
| `{method, path, status}`, the raw URL with IDs | 95,236 | 279 MB |
| `{method, route, status, user_id}` | 88,563 | 260 MB |

And this is per metric. A histogram with 10 buckets multiplies by 12. One careless label can take down Prometheus, or produce a five-figure bill from a hosted vendor.

- **Label values must come from a small, fixed set**: method, route template (`/orders/:id`), status class, region, version.
- **Never** user IDs, order IDs, emails, raw URLs, error messages or timestamps.
- Unknown routes get one value, like `"unmatched"`, not the raw path.
- Questions about single users belong to logs, traces and wide events (Topic 01).

## Naming

- `snake_case`, with the **unit** as a suffix, in **base units**: `_seconds`, `_bytes`, not milliseconds or megabytes.
- Counters end in `_total`: `http_requests_total`, `jobs_failed_total`.
- A `namespace_` prefix for the app or library: `shop_orders_placed_total`.
- Ratios between 0 and 1, not percentages.

## Storage and retention

A single Prometheus keeps data on local disk, typically for 15 days. For longer retention, high availability and a global view across clusters, add **Thanos**, **Grafana Mimir** or **VictoriaMetrics**, or use a hosted service. Run two Prometheus servers per cluster, scraping the same targets. Counters make that safe.

## In production

- **Every service exposes** RED metrics per route (Topic 06) and the default process metrics.
- **Alert on `up == 0`** and on a target disappearing from discovery.
- **Watch your own cardinality**: `count by (__name__) ({__name__=~".+"})` shows the biggest metrics. Set limits per scrape (`sample_limit`).
- **Business metrics too**: orders placed, payments failed, sign-ups. They often catch what technical metrics miss.
- **Scrape interval 15 to 30 s.** Shorter costs more and rarely helps.

## Common mistakes

- Gauges that reset on read, instead of counters.
- `sum()` before `rate()`.
- Raw paths or IDs as labels.
- Milliseconds in one service and seconds in another.
- Summaries, which cannot be combined across pods, where a histogram was needed.
- A `rate()` window shorter than a few scrape intervals.

## Advantages and disadvantages

**Advantages**

- Cheap and complete: cost does not grow with traffic.
- Fast queries over months, ideal for dashboards and alerts.
- Pull makes missing targets visible.

**Disadvantages**

- No detail about single events: aggregation throws it away.
- Label cardinality must be designed and guarded.
- Short-lived jobs and some network setups do not fit pulling well.

## When to use it, and when not

**Use it when**

- Rates, errors, durations, resource use and business counts of everything in production.

**Avoid it when**

- Questions about single users or requests: use logs, traces or wide events instead.

## Interview questions

**Why use a counter and `rate()` instead of a gauge of requests per second?** A counter is correct for any number of scrapers and survives missed scrapes, and `rate()` computes the per-second increase over any window and handles restarts. A gauge computed in the app loses data when scrapes are missed or duplicated, and fixes the window in advance.

**What is cardinality, and why does it matter?** The number of distinct label combinations, each a separate time series. Memory and cost grow with it. Labels with unbounded values like user IDs or raw URLs create millions of series and can take down the monitoring system.

## Exercises

1. A histogram with 8 buckets has labels `route` (20 values) and `status` (5 values). How many series does it create?
2. Why is `rate(sum(http_requests_total)[5m])` wrong?

<details><summary>Answers</summary>

1. 20 × 5 × (8 buckets + `+Inf` + sum + count) = 100 × 11 = 1,100.
2. Summing first hides the reset of one pod's counter inside the total, so `rate()` sees a drop it cannot interpret. Rate each series, then sum: `sum(rate(http_requests_total[5m]))`.
</details>

## Summary

A metric is a named, labelled time series, and each label combination is its own series. Count events with counters and read them with `rate()`, which handles restarts and works for any number of scrapers. Gauges are for values that go up and down. Histograms record distributions that can be combined. Prometheus pulls `/metrics` from every target and knows when one is down. Always rate before summing. Keep labels to small, fixed sets of values, name metrics with units in base units, and keep detail about single events out of metrics.

## Quiz

1. Which metric type for "requests handled"? For "jobs waiting"?
2. What does `rate()` do when a counter drops?
3. Why is pulling useful for detecting failures?
4. Why can summaries not be combined across pods?
5. Which of these may be labels: route template, user ID, status code, raw URL, region?

<details><summary>Quiz answers</summary>

1. A counter. A gauge.
2. It treats the drop as a reset and counts the new value as the increase since then.
3. Prometheus notices when a target does not answer: `up == 0`.
4. Quantiles cannot be averaged. Histograms can be combined by adding their buckets.
5. Route template, status code, region. Not user ID or raw URL.

</details>

## Runnable code

- [code/prometheus.ts](code/prometheus.ts): Counters, gauges and histograms in the text format scraped over real HTTP, rate() across a restart, a reset-on-read gauge against a counter with two scrapers, and series counts for three label choices

---

← [Log Aggregation](../03-log-aggregation/) · [Histograms and Percentiles](../05-histograms-and-percentiles/) →
