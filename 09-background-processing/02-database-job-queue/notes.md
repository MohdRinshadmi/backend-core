# A Job Queue in Your Database — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Transaction + `SKIP LOCKED` + lease = a reliable queue without a new system.

## The life of a row
ready → running → done
running → ready (error with attempts left, lease expired) · running → dead

## Three numbers
| | Start with |
|---|---|
| Lease | 30 s |
| Heartbeat | 10 s (a third) |
| Rescuer | every 10 s |

## Unique index over…
| States | Effect |
|---|---|
| ready + running | at most one at all |
| ready only | one is running, one more may wait: right for "rebuild" |

## What trips people up
- `now()` in Postgres is the time of the transaction's start, the same for all statements in it.
- The clock of the database counts, not that of the worker. Let the database calculate `lease_until`.
- The claim is committed, but the answer never reaches the worker. The expired lease solves that too.
- SQLite has one writer at a time, so it needs no `SKIP LOCKED`. The rest is the same.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
