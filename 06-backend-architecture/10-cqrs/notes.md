# CQRS — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Writing protects rules. Reading serves screens.

## Commands and queries
| | Command | Query |
|---|---|---|
| Changes something | Yes | Never |
| Returns | ID, version, error | Data |
| Goes through | Use case, aggregate | SQL directly |
| Can be repeated | With a key | Always |

## Projection, one step
`BEGIN → is this event newer than the position? → change the table → set the position → COMMIT`

## Rebuilding without a gap
new table → play from 0 → catch up → compare → switch → drop the old one

## Before events: cheaper ways
index → better query → view → materialised view → column kept by a trigger → projection

## What trips people up
- `points = points + 1` in a projection without a stored position.
- A projection that calls another service: rebuilding then gives a different result.
- Two projections that depend on each other.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
