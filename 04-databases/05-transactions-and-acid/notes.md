# Transactions and ACID — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
BEGIN … COMMIT: all of it or none of it.

## Write-ahead log
log first → flush → COMMIT returns → data pages later. After a crash, replay the log: finish committed work, ignore the rest.

## Pattern for outside calls
```
tx 1: save order "payment pending"
call the payment provider with an idempotency key       ← no transaction open
tx 2: save the result
job: look up orders that stayed "pending"
```

## Three outcomes of COMMIT
success · failure · **unknown** (the connection broke). Only an idempotency key or a lookup resolves the third.

## What trips people up
- In Postgres, after one error everything fails until ROLLBACK: `current transaction is aborted`.
- Sequences do not roll back, so IDs have gaps.
- In MySQL, `CREATE TABLE` commits silently. In Postgres, DDL is transactional.
- Autocommit: without BEGIN, every statement is its own transaction.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
