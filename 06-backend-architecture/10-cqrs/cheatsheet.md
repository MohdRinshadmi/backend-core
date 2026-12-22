# CQRS — Cheat Sheet

```sql
CREATE MATERIALIZED VIEW sales_per_day AS SELECT date(created_at) AS day, sum(total) FROM orders GROUP BY 1;
CREATE UNIQUE INDEX ON sales_per_day (day);
REFRESH MATERIALIZED VIEW CONCURRENTLY sales_per_day;      -- level 2, no events needed

CREATE TABLE projections (name text PRIMARY KEY, position bigint NOT NULL);
```

```ts
// read-your-writes: wait until the projection has seen my change
async function waitFor(name: string, position: number, ms = 500) {
  const end = Date.now() + ms;
  while ((await positionOf(name)) < position) { if (Date.now() > end) return false; await sleep(10); }
  return true;
}
```

| Symptom | Level |
|---|---|
| Entities full of fields that only lists need | 1 |
| A dashboard is slow in spite of indexes | 2 |
| Search, facets, other storage | 3 |
| Every change must be traceable for ever | 4 |
