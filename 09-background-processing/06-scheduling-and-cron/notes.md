# Scheduling and Cron — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Scheduler = adds jobs. Everything else is the work of the queue.

## Three decisions per schedule
| | Options |
|---|---|
| Missed | skip · once · all |
| Previous one still running | skip · allow · replace |
| Time zone | UTC for technology · zone by name for people |

## Clock changes
forward: an hour is missing · back: an hour exists twice
Berlin: 02:00–03:00. Other countries change at other times, some at midnight.

## Planned time, not now()
as a key · in the payload · for the period

## What trips people up
- Both day fields restricted means OR.
- In cron files, `%` is a line break and `PATH` is nearly empty.
- Sunday is 0, in many versions 7 as well. Some libraries have a sixth field for seconds at the front.
- `0 0 31 * *` runs in only seven months. For the last day of the month, run daily and check whether tomorrow is the 1st.
- `setTimeout` can manage at most 2^31 − 1 ms, about 24.8 days.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
