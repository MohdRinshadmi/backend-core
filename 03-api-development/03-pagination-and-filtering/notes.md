# Pagination, Filtering and Sorting — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Offset = "skip N". Cursor = "after this row".

## Keyset recipe
1. Sort by `(column, id)`.
2. `WHERE (column, id) < (last.column, last.id)`.
3. Index on the same columns in the same order.
4. Fetch `limit + 1`.
5. Encode the last row's values as the cursor.

## Response
```json
{ "data": [], "next_cursor": "WzE3…", "has_more": true }
```

## Filters
- Allow-list of filter and sort names.
- Put them in the cursor, or refuse a cursor used with different ones.
- Cap the limit on the server.

## What trips people up
- Cursor on a column that changes (`updated_at`): rows move and may be missed or repeated.
- NULL in the sort column.
- Forgetting the tenant or owner filter in the cursor query.
- `count(*)` on every request.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
