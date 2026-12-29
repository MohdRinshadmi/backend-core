# Histograms and Percentiles — Cheat Sheet

```promql
# p99 over all pods, per route
histogram_quantile(0.99, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))

# share of requests under 300 ms (needs a bucket at 0.3)
sum(rate(http_request_duration_seconds_bucket{le="0.3"}[5m]))
  / sum(rate(http_request_duration_seconds_count[5m]))

# average (only as a companion, never alone)
sum(rate(http_request_duration_seconds_sum[5m])) / sum(rate(http_request_duration_seconds_count[5m]))
```

```ts
new client.Histogram({
  name: "http_request_duration_seconds", help: "…", labelNames: ["route", "status"],
  buckets: [0.01, 0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2.5, 5],   // dense where requests are, 0.3 = the SLO
});
```

```bash
k6 run --vus 50 script.js                               # closed loop: careful
# open model, fixed arrival rate, measures from the planned time:
#   scenarios: { load: { executor: "constant-arrival-rate", rate: 200, timeUnit: "1s", duration: "5m", preAllocatedVUs: 100 } }
```

| Fan-out calls | P(at least one ≥ p99) |
|---|---|
| 1 | 1% |
| 10 | 9.6% |
| 20 | 18.2% |
| 100 | 63.4% |
