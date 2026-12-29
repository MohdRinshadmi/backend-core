# Metrics and Prometheus — Cheat Sheet

```promql
up == 0                                                     # targets down
sum by (route) (rate(http_requests_total[5m]))              # throughput
sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))   # error ratio
histogram_quantile(0.99, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))
increase(payments_failed_total[1h])
topk(5, sum by (pod) (rate(container_cpu_usage_seconds_total[5m])))
count by (__name__) ({__name__=~".+"})                      # series per metric: find cardinality
```

```yaml
# Recording rule: compute once, query cheaply
groups:
  - name: api
    rules:
      - record: route:http_requests:rate5m
        expr: sum by (route) (rate(http_requests_total[5m]))
```

```ts
import client from "prom-client";
client.collectDefaultMetrics();
const orders = new client.Counter({ name: "shop_orders_placed_total", help: "Orders placed.", labelNames: ["payment_method"] });
orders.inc({ payment_method: "card" });
const queue = new client.Gauge({ name: "shop_jobs_waiting", help: "Jobs waiting.", collect() { this.set(getQueueLength()); } });
```

| Suffix | Meaning |
|---|---|
| `_total` | counter |
| `_seconds`, `_bytes` | base units |
| `_bucket`, `_sum`, `_count` | histogram parts |
| `_ratio` | 0 to 1 |
