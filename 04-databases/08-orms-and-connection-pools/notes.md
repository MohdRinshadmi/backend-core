# ORMs, N+1 and Connection Pools — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Know which SQL runs, how many times, and how long each connection is held.

## N+1
**Find:** query count per request in logs and tests.
**Fix:** to-one → join. To-many → a second query with `= ANY($1)`. GraphQL → DataLoader.

## Little's Law
`connections in use = requests per second × seconds each holds one`. 400/s × 0.05 s = 20.

## Sizing
Start with about twice the database's cores **in total**, divide among instances, measure, adjust. Leave room for migrations, admin access and deploys, when old and new instances run together.

## Settings worth setting
max · acquire timeout · idle timeout · maximum lifetime · statement timeout

## PgBouncer, transaction mode
Many clients share few connections. Session features do not work as expected: `SET`, `LISTEN`, session advisory locks.

## What trips people up
- `await` in a loop with the ORM inside it.
- `Promise.all` with 100 queries: they queue for the pool, and other requests starve.
- `findMany()` without a limit.
- An ORM loading a full object to change one field, causing lost updates.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
