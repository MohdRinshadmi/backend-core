# Relational Modeling — Cheat Sheet

```sql
-- one to many
customer_id bigint NOT NULL REFERENCES customers(id)
-- many to many
CREATE TABLE memberships (
  user_id bigint REFERENCES users(id), team_id bigint REFERENCES teams(id),
  role text NOT NULL, PRIMARY KEY (user_id, team_id)
);
CREATE INDEX ON memberships (team_id);                              -- for the other direction
-- at most one per group
CREATE UNIQUE INDEX ON addresses (user_id) WHERE is_default;
-- no overlapping bookings (Postgres; needs the btree_gist extension)
EXCLUDE USING gist (room_id WITH =, during WITH &&)
-- case-insensitive unique email
CREATE UNIQUE INDEX ON users (lower(email));
```

| Data | Type |
|---|---|
| Money | `bigint` in minor units, or `numeric` |
| Moment in time | `timestamptz` |
| Birthday | `date` |
| Short text | `text` + `CHECK (length(x) <= 200)` |
| Status | `text` + `CHECK`, or an enum |
| Truly variable fields | `jsonb` |
