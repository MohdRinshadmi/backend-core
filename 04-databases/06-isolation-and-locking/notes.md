# Isolation Levels and Locking — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Ask about every read-then-write: "What if someone else does the same between my two lines?"

## Choose the simplest tool that fits
1. A constraint (unique, exclusion, check)
2. One atomic `UPDATE … WHERE`
3. A version column, when conflicts are rare or a person is editing
4. `SELECT … FOR UPDATE`, when conflicts are common
5. `SERIALIZABLE` with retry, for rules over many rows

## Postgres behaviour
- **Read Committed**: each statement sees a new snapshot.
- **Repeatable Read**: one snapshot for the whole transaction. A conflicting write gives error `40001`.
- **Serializable**: also detects write skew. Retry on `40001`.
- Deadlock gives `40P01`. Retry as well, always from BEGIN.

## Lock strengths
`FOR UPDATE` blocks other writers and lockers. `FOR NO KEY UPDATE` lets foreign key checks pass. `FOR SHARE` allows other readers with locks.

## What trips people up
- `FOR UPDATE` cannot lock rows that do not exist yet.
- A lock taken in autocommit is released at once.
- Advisory locks of session level and PgBouncer transaction mode do not mix.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
