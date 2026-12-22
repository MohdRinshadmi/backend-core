# Relational Modeling — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Make wrong data impossible to store, rather than checking for it.

## Designing step by step
1. Write down the things (entities) and the sentences that connect them.
2. "A customer **has many** orders" → foreign key on `orders`.
3. "A student takes **many** courses, a course has **many** students" → join table.
4. For each column ask: does this depend only on the key of this table?
5. For each rule ask: can a constraint enforce it?

## Constraint toolbox
| Tool | Enforces |
|---|---|
| `NOT NULL` | Always present |
| `CHECK` | A rule within one row |
| `UNIQUE` | No duplicates |
| Partial unique index | No duplicates among *some* rows |
| `REFERENCES` | The other row exists |
| `EXCLUDE` (Postgres) | No overlapping ranges |

## Foreign key actions
`ON DELETE RESTRICT` is the safe default. `CASCADE` suits true parts of a whole, such as order lines. `SET NULL` suits optional links.

## What trips people up
- `NULL = NULL` is not true, so a `UNIQUE` column accepts many NULLs (Postgres 15+ offers `NULLS NOT DISTINCT`).
- A `CHECK` passes when its result is NULL.
- `CASCADE` from a top-level table can delete far more than you expected.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
