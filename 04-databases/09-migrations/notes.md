# Schema Migrations — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
At every moment, the schema must work with both the running version and the next.

## The six steps of a rename
| Step | Type | Old column | New column |
|---|---|---|---|
| 1 Add column | migration | read + write | – |
| 2 Write both | deploy | read + write | write |
| 3 Backfill | job | read + write | write |
| 4 Read new | deploy | write | read + write |
| 5 Stop old writes | deploy | – | read + write |
| 6 Drop column | migration | gone | read + write |

If the old column is `NOT NULL`, remove that constraint **before step 5**, or inserts by the new code will fail.

## Runner duties
run in order · record what ran · detect changed files (checksum) · one runner at a time (advisory lock) · one transaction per file where possible

## Backfill duties
small batches by primary key · safe to repeat · pause when replicas lag · finish with a check that nothing is missing

## What trips people up
- The backfill starts before all old instances have stopped, and new gaps appear.
- A `NOT NULL` column without a default breaks the old code's inserts.
- ORMs that `SELECT` every known column fail at once when one is dropped. Tell the ORM to ignore it one release earlier.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
