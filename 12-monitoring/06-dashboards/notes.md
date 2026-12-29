# Dashboards — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Five seconds to "is it OK?", thirty to "where not?". Start from the question, not from the metrics.

## Methods
RED per route (services) · USE per resource · golden signals = latency, traffic, errors, saturation

## Saturation
wait ∝ ρ / (1 − ρ) · fine at 50%, painful at 95%, failing past 100% · event loop lag, pool waits, queue age

## Layout
summary row → per route → resources → dependencies → business · deploy markers · units · thresholds · links

## What trips people up
- Totals hide small, important routes.
- Zoomed-out graphs average spikes away. Use max.
- Averaged percentiles, stacked graphs, spaghetti panels.
- Dashboards without owners rot.
- A dashboard is not an alert.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
