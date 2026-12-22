# Priorities and Fairness — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Order is a promise to somebody. Say to whom, and measure it.

## Strategies
| | Good | Bad |
|---|---|---|
| First come | simple | one blocks all |
| In turn | fair, uses all workers | state per customer |
| Limit | simple | idle workers |
| Slow lane for bulk | simple, effective | threshold has to be chosen |
| Strict priority | urgent is fast | starvation |
| Ageing | nobody starves | harder to predict |
| Separate pools | short ones never wait for long ones | reserved, sometimes idle |

## Better than numbers
within-10s · within-5min · within-1h · within-1d, each with an alarm

## What trips people up
- Order is only decided when a worker becomes free. With prefetch 100, it was decided long ago.
- Fair by number of jobs is not fair by time. One customer may have jobs of 10 minutes.
- Retries of one customer count as their load, too.
- Workers that listen to several queues need *weights* (6:3:1), not a strict order.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
