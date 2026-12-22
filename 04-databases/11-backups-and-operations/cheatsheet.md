# Backups and Daily Operations — Cheat Sheet

```bash
pg_dump -Fc -d shop -f shop.dump                       # logical backup
pg_restore -d shop_test --jobs 4 shop.dump             # restore in parallel
pg_restore --list shop.dump | head                     # what is inside?
pgbackrest --stanza=main --type=time --target='2026-01-31 14:04:59+00' restore
sqlite3 app.db ".backup 'copy.db'"                     # do not simply copy a file that is in use
```

```sql
SELECT pg_size_pretty(pg_database_size(current_database()));
SELECT relname, n_dead_tup, last_autovacuum FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;
SELECT datname, age(datfrozenxid) FROM pg_database ORDER BY 2 DESC;
SELECT pg_cancel_backend(pid);                         -- stop a query; pg_terminate_backend ends the connection
```

| Alert | Example limit |
|---|---|
| Last good backup older than | 26 hours |
| Last successful test restore older than | 8 days |
| Connections used | 80% |
| Disk full in | 7 days at current growth |
| Oldest transaction | 10 minutes |
| Replication lag | 30 seconds |
