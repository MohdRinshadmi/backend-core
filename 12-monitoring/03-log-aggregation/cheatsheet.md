# Log Aggregation — Cheat Sheet

```logql
{namespace="shop", service="api"} |= "payment"                       # lines containing a word
{service="api", level="error"} | json | route="/checkout"             # parse JSON, filter a field
{service="api"} | json | duration_ms > 1000 | line_format "{{.route}} {{.duration_ms}}"
sum by (route) (count_over_time({service="api"} | json | status >= 500 [5m]))   # logs → numbers
```

```
# Kibana (KQL)
service:"api" and level:"error" and route:"/checkout"
http.status_code >= 500 and not user_agent:*bot*
```

```yaml
# Fluent Bit: tail pod logs, parse JSON, add Kubernetes metadata, drop health checks
[INPUT]
    Name   tail
    Path   /var/log/containers/*.log
    Parser cri
    storage.type filesystem          # disk buffer
[FILTER]
    Name   kubernetes
    Match  *
    Merge_Log On                     # parse the JSON line into fields
[FILTER]
    Name   grep
    Match  *
    Exclude log /health
```

| | Elasticsearch | Loki |
|---|---|---|
| index | every field | labels |
| cost | high | low |
| best for | search anything | a service's logs in a time range |
