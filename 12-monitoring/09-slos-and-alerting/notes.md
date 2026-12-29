# SLOs and Alerting — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
SLI = good / valid events · SLO = target over a window · SLA = contract, looser · error budget = 1 − SLO

## Numbers
99.9% / 30 d = 43.2 min · 99.99% = 4.3 min · burn rate 14.4× for 1 h = 2% of the budget · 6× for 6 h = 5% · 1× for 3 d = 10%

## Alerts
page: 1 h & 5 min > 14.4×, or 6 h & 30 min > 6× · ticket: 3 d & 6 h > 1× · symptoms, not causes · runbook on every page

## Alertmanager
grouping · inhibition · silences · routing

## What trips people up
- Paging on CPU, memory, single errors.
- Thresholds: noisy, late, blind to slow burns.
- Average latency as an SLI.
- An SLO with no budget policy.
- Ratios on very low traffic.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
