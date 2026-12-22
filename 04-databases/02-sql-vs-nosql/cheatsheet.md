# SQL vs NoSQL — Cheat Sheet

| Need | First choice | Move when |
|---|---|---|
| Orders, users, money | PostgreSQL | – |
| Flexible attributes | Postgres `jsonb` | – |
| Sessions, cache, counters | Redis | – |
| Text search | Postgres full text | Facets, typo tolerance, relevance tuning → Elasticsearch |
| Analytics | Postgres replica | Billions of rows → ClickHouse, BigQuery |
| Similarity search | pgvector | Very large sets with strict latency |
| Millions of writes per second | Cassandra, ScyllaDB, DynamoDB | – |

```
PK          SK                     answers
USER#7      PROFILE                one user
USER#7      ORDER#2026-01-31#42    a user's orders, by date
GSI1PK = STATUS#open, GSI1SK = date    all open orders, by date
```

```sql
-- documents inside Postgres
CREATE INDEX ON products USING gin (attributes jsonb_path_ops);
SELECT * FROM products WHERE attributes @> '{"color": "red"}';
```
