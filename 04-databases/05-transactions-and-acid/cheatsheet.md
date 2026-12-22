# Transactions and ACID — Cheat Sheet

```sql
BEGIN;
UPDATE accounts SET balance = balance - 50 WHERE id = 1 AND balance >= 50;   -- must report 1 row
UPDATE accounts SET balance = balance + 50 WHERE id = 2;
COMMIT;

SAVEPOINT before_optional_step;
ROLLBACK TO before_optional_step;

SET idle_in_transaction_session_timeout = '10s';
SELECT pid, now() - xact_start AS age, state, query FROM pg_stat_activity
WHERE xact_start IS NOT NULL ORDER BY age DESC;                              -- the oldest open transactions
```

| Letter | Broken without it |
|---|---|
| A | Money leaves, and never arrives |
| C | Orders for customers who do not exist |
| I | Reading half of a transfer |
| D | "Saved!", then a power cut, then nothing |

| Inside | Outside |
|---|---|
| Reads and writes in this database, inserting an outbox row | HTTP, email, files, queues, waiting for users |
