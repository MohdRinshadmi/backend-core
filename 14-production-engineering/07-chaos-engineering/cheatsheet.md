# Chaos Engineering — Cheat Sheet

Experiment template:

```
Name:          Recommendations slow
Steady state:  checkout p99 < 400 ms, errors < 1%, orders/min within 10% of last week
Hypothesis:    with +800 ms on 10% of recommendation calls, steady state holds
Fault:         latency 800 ms, 10% of calls, checkout → recommendations, 15 min
Blast radius:  one cell, staging first
Abort:         errors > 5% (≥ 40 requests) or orders/min −20% → remove fault
Owner / comms: name, #incidents channel, on-call informed
Result:        holds / fails / aborted → findings, tickets
```

```yaml
# Istio: inject a fault for 10% of requests
http:
  - fault:
      delay: { percentage: { value: 10 }, fixedDelay: 800ms }
      abort: { percentage: { value: 5 }, httpStatus: 503 }
    route: [{ destination: { host: recommendations } }]
```

| Fault | Tool examples |
|---|---|
| kill pods / instances | Chaos Mesh, LitmusChaos, AWS FIS, Chaos Monkey |
| network latency / loss | Toxiproxy, tc netem, Istio fault injection |
| CPU / memory / disk | stress-ng, Chaos Mesh StressChaos |
| zone / region | AWS FIS, game day with traffic shift |

Ladder: unit test with a fake dependency → staging → one prod instance → % of prod traffic → a zone → automated weekly.
