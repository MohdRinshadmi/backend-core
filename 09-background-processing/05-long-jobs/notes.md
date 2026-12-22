# Long Jobs — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Batch → effect → checkpoint. In this order.

## Duplicates after a crash
from the top: everything · checkpoint: one batch · checkpoint + key, or the same transaction: none

## Between two batches
1 cancelled? 2 SIGTERM? 3 still mine? 4 progress 5 pause if the database falls behind

## Cursor
unique, unchanging, sorted. ID or (time, ID). Never OFFSET.
New entries during the run: store the upper limit at the start, if they should not count.

## What trips people up
- `updated_at` as a cursor: rows that change during the run move to the end and come twice, or for ever.
- IDs of transactions that commit late can be smaller than your cursor. For a running import, keep some distance from the end.
- After a change in the sorting, an old checkpoint is worthless. Write a version into it.
- A retry must not reset `cursor`.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
