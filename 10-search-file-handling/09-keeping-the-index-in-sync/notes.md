# Keeping the Index in Sync — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
"Something has changed" + read the current row + version = order no longer matters.

## The worker
take IDs → remove duplicates → read rows → `_bulk` with version → 409 is fine → delete lines

## Rebuild
new index → write to both → copy → check → alias → keep the old one

## Compare
number: every few minutes · ID + version: nightly · in **both** directions

## What trips people up
- Deleted documents keep their version for only 60 s (`index.gc_deletes`).
- A document from several tables must be renewed when *any* of them changes. Its version then has to grow with each of these changes.
- The worker must read from the primary database. A replica may not have the change yet.
- `_reindex` copies from the index, not from the truth.
- A restored backup of the database has *lower* versions than the index. Then build anew.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
