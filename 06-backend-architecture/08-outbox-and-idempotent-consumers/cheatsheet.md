# Outbox and Idempotent Consumers — Cheat Sheet

```sql
CREATE TABLE outbox (
  id uuid PRIMARY KEY, seq bigint GENERATED ALWAYS AS IDENTITY, type text NOT NULL,
  subject text NOT NULL, payload jsonb NOT NULL, created_at timestamptz DEFAULT now(), sent_at timestamptz
);
CREATE INDEX ON outbox (seq) WHERE sent_at IS NULL;        -- small, whatever the size of the table

CREATE TABLE processed_events (consumer text, event_id uuid, at timestamptz DEFAULT now(), PRIMARY KEY (consumer, event_id));

-- relay
SELECT * FROM outbox WHERE sent_at IS NULL ORDER BY seq LIMIT 100;
-- publish each, then
UPDATE outbox SET sent_at = now() WHERE id = ANY($1);
-- alarm
SELECT now() - min(created_at) FROM outbox WHERE sent_at IS NULL;
```

| Crash after | Result |
|---|---|
| Saving, before COMMIT | Nothing happened |
| COMMIT | Relay publishes later |
| Publishing, before marking | Published twice |
| Effect + inbox, before ack | Delivered again, ignored |
