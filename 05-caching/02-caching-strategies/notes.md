# Caching Strategies — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One source of truth. The cache is a copy that may be deleted at any time.

## Orders compared
| On write | Problem |
|---|---|
| Delete, then write DB | A reader reloads the old value in between, and it stays |
| Write DB, then update cache | Two writers may finish in different orders |
| **Write DB, then delete** | Only a rare race with a slow reader |

## Closing the race
- Version in the value: refuse to store an older one (a small Lua script).
- Second delete after about a second.
- Leases, as in Topic 08.
- Deleting from the database log, as in Topic 04.

## Failures
Cache down on read → treat as a miss. Cache down on delete → stale until the TTL, so retry through a queue.

## What trips people up
- `null` from the cache and "cached null" look alike. Store JSON, so "not found" is the text `null`.
- Deleting inside the transaction, before COMMIT.
- A cache timeout longer than the database query it replaces.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
