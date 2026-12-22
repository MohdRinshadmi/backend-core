# Sagas — Cheat Sheet

```sql
CREATE TABLE sagas (
  id text PRIMARY KEY, type text NOT NULL, status text NOT NULL, step int NOT NULL DEFAULT 0,
  data jsonb NOT NULL, attempts int NOT NULL DEFAULT 0, next_run_at timestamptz, updated_at timestamptz
);
-- stuck?
SELECT * FROM sagas WHERE status IN ('running', 'compensating') AND updated_at < now() - interval '15 minutes';
```

| Action | Compensation |
|---|---|
| Reserve stock | Release |
| Charge card | Refund |
| Authorise card | Cancel authorisation (cheaper than a refund) |
| Create account | Deactivate |
| Send email | A second email with an apology |

**Checklist:** state stored · keys fixed · compensations idempotent · time limit · alarm for stuck ones · intermediate status not used by others
