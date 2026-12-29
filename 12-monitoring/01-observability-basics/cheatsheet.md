# Observability Basics — Cheat Sheet

| Question | Signal | Typical tool |
|---|---|---|
| Is something wrong? Since when? | metrics | Prometheus + Grafana |
| Where did the time go? | traces | Jaeger, Tempo, Honeycomb |
| What happened in this case? | logs | Loki, Elasticsearch |
| What do failing requests share? | wide events | Honeycomb, ClickHouse, BigQuery |
| Which function burns CPU? | profiles | Pyroscope, Parca |

```json
{ "ts": "2026-12-22T14:05:31.204Z", "level": "info", "msg": "request",
  "service.name": "shop-api", "service.version": "2.4.1", "deployment.environment": "production",
  "http.route": "/checkout", "http.status_code": 504, "duration_ms": 2207,
  "tenant": "acme", "cart.size": 1342, "region": "eu",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736", "span_id": "00f067aa0ba902b7" }
```

```
During an incident:
1. metrics: what, since when, how bad?
2. traces: where in the request?
3. events/logs: what do the bad ones share?
4. profiles: which code?
```
