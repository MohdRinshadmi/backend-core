# Indexing — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Sorted copy + pointers = find without reading everything.

## Design recipe
1. Write the query.
2. Equality columns first, in any order.
3. Then the `ORDER BY` column, or the range.
4. Add `INCLUDE` columns if an index-only scan is worth it.
5. Check the plan with realistic data.

## Index types in Postgres
| Type | For |
|---|---|
| B-tree | Almost everything |
| GIN | `jsonb`, arrays, full text, trigrams |
| GiST | Ranges, geometry |
| BRIN | Huge tables stored in time order |
| HNSW (pgvector) | Similarity |

## Selectivity
If the condition keeps 1% of rows, use the index. If it keeps half, scan. The border depends on row size, cache and disk.

## What trips people up
- `WHERE lower(email) = …` needs an index on `lower(email)`.
- `LIKE 'abc%'` needs the right collation or `text_pattern_ops` in Postgres.
- An index-only scan needs recently vacuumed pages.
- `status <> 'done'` is rarely helped by a normal index. Use a partial one.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
