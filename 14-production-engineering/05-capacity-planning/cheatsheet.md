# Capacity Planning — Cheat Sheet

| Formula | Meaning |
|---|---|
| `L = λ × W` | Little's law: in flight = arrival rate × time in system |
| `W ≈ S / (1 − u)` | simple queue: latency grows sharply near full |
| `instances = peak / capacity_per_instance × N/(N−1)` | survive losing one of N zones |
| `months_left = ln(limit / now) / ln(1 + g)` | compound growth g per month |
| `act_by = months_left − lead_time` | when to start the upgrade |

```bash
# k6: ramp concurrency, watch p99
k6 run --vus 1 --duration 30s script.js
k6 run --stage 1m:10,1m:50,1m:100 script.js
# autocannon for a quick look
npx autocannon -c 32 -d 20 http://localhost:3000/
```

| Typical CPU target | Workload |
|---|---|
| 50–65% | latency-sensitive APIs |
| 70–80% | tolerant services |
| 90%+ | batch, queues |

Checklist: load balancer · instances · DB connections, CPU, IOPS, storage · cache memory · queue throughput · third-party rate limits · cloud quotas (instances, IPs, API calls) · people (on-call load).
