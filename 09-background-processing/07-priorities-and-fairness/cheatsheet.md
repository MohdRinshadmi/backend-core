# Priorities and Fairness — Cheat Sheet

```ts
// in turn: who was served longest ago?
const next = tenants.filter((t) => t.ready > 0).sort((a, b) => a.lastServed - b.lastServed)[0];

// slow lane for bulk work
const lane = (await openJobs(tenantId)) > 100 ? "bulk" : "normal";

// weights instead of strict order: 6 of 10 looks go to the urgent queue first
const order = ["urgent", "urgent", "normal", "urgent", "bulk", "urgent", "normal", "urgent", "normal", "urgent"];

// ageing: one level per minute
const rank = (j: Job) => j.priority - (now - j.addedAt) / 60_000;
```

| Work | Concurrency |
|---|---|
| HTTP, mail | 20–100 |
| Database | ≤ pool size |
| CPU | Cores |
| Memory | Free memory / need per job |

```sql
-- who is waiting, and for how long?
SELECT tenant_id, count(*), now() - min(run_at) AS oldest
FROM jobs WHERE state = 'ready' AND run_at <= now() GROUP BY 1 ORDER BY 3 DESC LIMIT 10;
```
