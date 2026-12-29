# Blast Radius — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Assume failure. Design so a bad change or a bad customer reaches a small part of the system.

## Rules
waves with bake time for every change (code, config, flags) · cells with a thin router · shuffle sharding for tenants · bounded retries · bulkheads: pools, limits, queues · static stability · no cross-region dependencies in the request path

## Numbers from the script
- Memory leak: 180 region-minutes all at once, 45 in 15-minute waves, 30 with hour-long bakes.
- Poison tenant: 99.5% down shared, 25% with 4 cells, 0.6% with shuffle sharding 2 of 20.
- 2 of 20 hosts: 190 pairs. 4 of 100: 3.9 million combinations.

## What trips people up
- Short canary, then global.
- "Only configuration" pushed everywhere.
- Retries that spread poison.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
