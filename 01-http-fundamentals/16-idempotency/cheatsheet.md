# Idempotency — Cheat Sheet

```
POST /charges
Idempotency-Key: 0b9f3c1e-…        one per user intention, the same on each retry
```

```sql
CREATE TABLE idempotency (
  user_id bigint, key text, body_hash text NOT NULL,
  status int, response jsonb, created_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
INSERT INTO idempotency (user_id, key, body_hash) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING;
-- 1 row → yours to process · 0 rows → look at what is there
```

| Case | Answer |
|---|---|
| First time | 201, processed |
| Repeat, finished | Same 201 and same body |
| Repeat, still running | 409 |
| Same key, new body | 422 |
| Validation failed | 422, and do not store the key |
