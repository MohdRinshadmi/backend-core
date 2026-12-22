# Backups and Daily Operations — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Nobody wants backups. Everybody wants restores.

## Two parts of PITR
**base backup** (the state at one moment) + **archived log** (each change after it) → replay up to the chosen time.

## 3-2-1
Three copies, two kinds of storage, one elsewhere. Add: one that cannot be changed or deleted for a fixed time.

## After an accidental DELETE
1. Note the exact time. Stop jobs that make it worse.
2. Restore to just before it, on **another** server.
3. Compare, and copy only the missing rows back.
4. Check, then write down what happened.

Never restore over the live database: you would lose everything written since.

## Postgres housekeeping
Vacuum frees dead rows. Long transactions stop it. Watch `age(datfrozenxid)` well before two billion.

## What trips people up
- `pg_dump` does not contain roles. Use `pg_dumpall --globals-only`.
- The backup job has been failing silently for months: alert on the **age of the last good backup**.
- The encryption key was stored only on the server that burned.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
