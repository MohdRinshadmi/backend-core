# Blast Radius — Cheat Sheet

| Technique | Limits | Example |
|---|---|---|
| Canary | fast failures of a change | 5% for 10 min, automated analysis |
| Waves + bake time | slow failures of a change | 1 zone → 1 region (bake hours) → waves of regions |
| Cells | any fault to one cell | router → cell 1..N, each a full stack |
| Shuffle sharding | a bad tenant | each tenant on k random of n hosts |
| Bulkheads | a slow dependency | pool per dependency, queue per tier |
| Per-tenant limits | a noisy tenant | rate limits, quotas |
| Static stability | control plane outage | serve with last known config |

Shuffle sharding: number of sets = C(n, k) = n! / (k! (n−k)!). Chance a random tenant shares the full set with another ≈ 1 / C(n, k).

| n hosts, k per tenant | C(n, k) |
|---|---|
| 8, 2 | 28 |
| 20, 2 | 190 |
| 100, 4 | 3,921,225 |

```ts
// cell routing: stable, simple, cached
const cellOf = (tenantId: string) => routingTable.get(tenantId) ?? hashToCell(tenantId);
```

Design review question: "If this breaks, who is affected, and how long until it stops spreading?"
