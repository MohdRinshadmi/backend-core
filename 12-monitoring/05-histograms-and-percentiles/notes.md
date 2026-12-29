# Histograms and Percentiles — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Latency is a distribution. p50 = normal, p95/p99 = bad. The average describes nobody.

## Combining
percentiles: never average (pods, time) · histograms: add buckets, then estimate · `sum by (le)`

## Buckets
cumulative counts `le` · estimate = linear inside the bucket · dense where requests are · a boundary at the SLO = exact share

## Tails at scale
fan-out of n calls: 1 − 0.99ⁿ pages hit a backend's p99 · closed-loop load tests hide stalls (coordinated omission)

## What trips people up
- Default buckets put everything in one bucket.
- Average of per-minute p99s ≠ p99 of the hour.
- Summaries cannot be merged.
- Low traffic makes high percentiles noise.
- Server metrics miss network time the user feels.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
