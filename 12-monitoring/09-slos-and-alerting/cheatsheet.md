# SLOs and Alerting — Cheat Sheet

| SLO | Downtime / 30 days | Downtime / year |
|---|---|---|
| 99% | 7.2 h | 3.65 days |
| 99.5% | 3.6 h | 1.8 days |
| 99.9% | 43.2 min | 8.8 h |
| 99.95% | 21.6 min | 4.4 h |
| 99.99% | 4.3 min | 53 min |

```
budget            = 1 - SLO
burn rate         = error ratio / budget
budget gone in    = window / burn rate
budget used in t  = burn rate * t / window
```

| Severity | Long | Short | Burn |
|---|---|---|---|
| Page | 1 h | 5 min | 14.4× |
| Page | 6 h | 30 min | 6× |
| Ticket | 3 d | 6 h | 1× |

```promql
# availability SLI
sum(rate(http_requests_total{code!~"5.."}[5m])) / sum(rate(http_requests_total[5m]))
# latency SLI: share under 300 ms
sum(rate(http_request_duration_seconds_bucket{le="0.3"}[5m])) / sum(rate(http_request_duration_seconds_count[5m]))
# fast burn
slo:errors:ratio_rate1h > 14.4 * 0.001 and slo:errors:ratio_rate5m > 14.4 * 0.001
```

```yaml
# alertmanager
route:
  group_by: [alertname, service]
  receiver: team-tickets
  routes:
    - matchers: [severity="page"]
      receiver: oncall-pager
inhibit_rules:
  - source_matchers: [alertname="DatabaseDown"]
    target_matchers: [severity="page"]
    equal: [cluster]
```
