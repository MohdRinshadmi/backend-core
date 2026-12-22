# Replication and Sharding — Cheat Sheet

| | Replication | Partitioning | Sharding |
|---|---|---|---|
| Splits data | no | yes | yes |
| Several servers | yes | no | yes |
| Read capacity | ✅ | – | ✅ |
| Write capacity | ❌ | – | ✅ |
| Easy joins | ✅ | ✅ | ❌ |

```sql
-- lag in seconds, run on the replica (grows when the primary is idle)
SELECT now() - pg_last_xact_replay_timestamp();
-- lag in bytes, run on the primary
SELECT client_addr, pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS bytes FROM pg_stat_replication;

CREATE TABLE events (id bigint, at timestamptz NOT NULL, body jsonb) PARTITION BY RANGE (at);
CREATE TABLE events_2026_01 PARTITION OF events FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
DROP TABLE events_2026_01;                   -- removes a month at once
```

| System | Possible shard key |
|---|---|
| B2B SaaS | `tenant_id` |
| Chat | `conversation_id` |
| Social network | `user_id` (the feed needs extra work) |
| Ride hailing | City for live data, rider for history |
