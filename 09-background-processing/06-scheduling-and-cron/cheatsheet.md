# Scheduling and Cron — Cheat Sheet

| Expression | Meaning |
|---|---|
| `*/5 * * * *` | Every 5 minutes |
| `17 * * * *` | Every hour, at minute 17 |
| `30 4 * * *` | Daily at 04:30 |
| `0 9 * * 1-5` | Monday to Friday at 09:00 |
| `0 6 1 * *` | On the first of the month at 06:00 |
| `0 0 13 * 5` | Every 13th **and** every Friday |

```sql
-- once per planned time, however many servers there are
INSERT INTO jobs (schedule, planned_at, type, payload)
VALUES ($1, $2, $3, jsonb_build_object('plannedAt', $2::timestamptz)) ON CONFLICT (schedule, planned_at) DO NOTHING;
```

```ts
await queue.upsertJobScheduler("nightly", { pattern: "30 4 * * *", tz: "Europe/Berlin" }, { name: "report" }); // BullMQ
await boss.schedule("report", "30 4 * * *", {}, { tz: "Europe/Berlin" });                                      // pg-boss
const minute = createHash("sha256").update(customerId).digest().readUInt32BE() % 60;                           // spread
```

```yaml
# Kubernetes
spec:
  schedule: "30 4 * * *"
  timeZone: "Europe/Berlin"          # otherwise the zone of the controller
  concurrencyPolicy: Forbid          # skip if the previous one is still running
  startingDeadlineSeconds: 3600      # an hour late is still all right
```
