# Message Queues — Cheat Sheet

```sql
-- a queue in Postgres
CREATE TABLE jobs (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, body jsonb NOT NULL,
  visible_at timestamptz NOT NULL DEFAULT now(), attempts int NOT NULL DEFAULT 0);
CREATE INDEX ON jobs (visible_at);

UPDATE jobs SET visible_at = now() + interval '1 minute', attempts = attempts + 1
WHERE id = (SELECT id FROM jobs WHERE visible_at <= now() ORDER BY visible_at LIMIT 1 FOR UPDATE SKIP LOCKED)
RETURNING *;                                        -- receive
DELETE FROM jobs WHERE id = $1 AND attempts = $2;   -- ack, only for this delivery
```

```ts
const pause = (attempt: number) => Math.random() * Math.min(600_000, 1000 * 2 ** attempt);   // backoff + jitter
```

| Setting | Start with |
|---|---|
| Visibility timeout | 3–5 × usual duration |
| Attempts | 5 |
| Prefetch | 1 for long jobs, 10–50 for short ones |
| Alarm | Oldest message > accepted delay; DLQ not empty |
