# Dashboards — Cheat Sheet

```promql
# RED per route
sum by (route) (rate(http_requests_total[$__rate_interval]))
sum by (route) (rate(http_requests_total{status=~"5.."}[$__rate_interval])) / sum by (route) (rate(http_requests_total[$__rate_interval]))
histogram_quantile(0.99, sum by (le, route) (rate(http_request_duration_seconds_bucket[$__rate_interval])))

# USE for Node and its pool
max(nodejs_eventloop_lag_p99_seconds)                       # saturation of the event loop
sum(db_pool_connections_in_use) / sum(db_pool_connections_max)   # utilization
sum(db_pool_waiting_acquires)                               # saturation
sum(rate(db_pool_acquire_timeouts_total[5m]))               # errors

# peaks that survive zooming out
max_over_time((sum(rate(http_requests_total{status=~"5.."}[1m])) / sum(rate(http_requests_total[1m])))[$__interval:1m])

# many pods: median and worst instead of spaghetti
quantile(0.5, rate(process_cpu_seconds_total[5m]))
max(rate(process_cpu_seconds_total[5m]))
```

| Signal | Service | Resource |
|---|---|---|
| traffic | req/s | utilization |
| errors | 5xx share | timeouts |
| latency | p50/p99 | wait time |
| saturation | queue, in-flight | queue length, lag |
