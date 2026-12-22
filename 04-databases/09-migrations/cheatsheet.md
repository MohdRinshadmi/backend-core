# Schema Migrations — Cheat Sheet

```sql
SET lock_timeout = '2s'; SET statement_timeout = '15min';

-- required column, no long lock
ALTER TABLE t ADD COLUMN c text;
--   … deploy code that fills it, backfill …
ALTER TABLE t ADD CONSTRAINT c_nn CHECK (c IS NOT NULL) NOT VALID;
ALTER TABLE t VALIDATE CONSTRAINT c_nn;              -- weak lock
ALTER TABLE t ALTER COLUMN c SET NOT NULL;           -- uses the proven check (v12+)
ALTER TABLE t DROP CONSTRAINT c_nn;

-- index without blocking writes; not inside a transaction
CREATE INDEX CONCURRENTLY IF NOT EXISTS t_c ON t (c);
SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;      -- failed builds

-- unique constraint from an existing index
ALTER TABLE t ADD CONSTRAINT t_c_key UNIQUE USING INDEX t_c_unique;
```

**Before merging:** works with the current code? · which lock, how long? · tested on production-sized data? · safe to run twice? · how do we go back?
