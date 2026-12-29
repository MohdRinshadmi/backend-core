# Metrics and Prometheus — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Instrument a service
Add prom-client to a Node API: default metrics, a request histogram by method, route and status, and two business counters. Run Prometheus and Grafana with Compose and graph throughput, error ratio and p95.

## 2. Find the bomb
Deploy a version that labels requests with the raw path, and generate traffic with random IDs. Watch Prometheus's memory and series count. Then stop it with a relabelling rule, without changing the app.

**Hint:** `metric_relabel_configs` with `action: labeldrop` or `replace`.

## 3. Write rate() correctly
Implement Prometheus's `rate()` including its extrapolation to the window edges, and compare with your simple version on series with resets and missing scrapes.

## 4. Long-term storage
Plan metrics retention for 13 months across three clusters. Compare Thanos, Mimir and a hosted service on cost, operations and query speed.
