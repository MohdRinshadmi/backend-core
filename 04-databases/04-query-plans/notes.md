# Query Plans and Optimization — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Measure → read the plan → change one thing → measure again.

## Reading order
Innermost first. For each node: how many rows in, how many out, how many loops, how long in total.

## Symptom → cause → fix
| Symptom | Cause | Fix |
|---|---|---|
| `Rows Removed by Filter` is large | Missing index | Index on the filter |
| Estimated 1, actual 90,000 | Bad statistics | `ANALYZE`, extended statistics |
| `loops=480000` | Nested loop on a big set | Fix the estimate, hash join |
| `external merge Disk` | Sort too big for memory | Index order, or `work_mem` |
| Many `Buffers: read` | Data not in cache | Read fewer pages |
| Fast plan, slow request | Many queries, or the network | Look for N+1 |

## Parameters
A prepared statement may switch to a **generic plan** that ignores the actual value. Good for even data, bad for skewed data.

## What trips people up
- `EXPLAIN ANALYZE DELETE` really deletes.
- Times exclude sending rows to the client.
- The second run is faster because of caching.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
