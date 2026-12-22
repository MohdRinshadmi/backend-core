# Scaling Up and Out — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Find the limit, move it, find the next one.

## The usual sequence of limits
one slow query → CPU of the application → connections to the database → reads → writes → size of the data

## Autoscaler
| Measure | For |
|---|---|
| CPU | Calculating |
| Open requests per instance | Waiting services |
| Age of the oldest message | Workers |
| Schedule | Known peaks |

## Reserve
With `n` instances and one failure: each at most `(n − 1) / n` of its limit. 2 → 50%, 3 → 66%, 10 → 90%.

## Time until help arrives
measuring 15–60 s + decision + start of a machine 1–3 min + start of the application + empty cache

## What trips people up
- A new instance with a cold cache and cold JIT is slower at first. Give it traffic gradually.
- WebSockets do not move to the new instance. The old ones stay full.
- The autoscaler of the application can starve the database.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
