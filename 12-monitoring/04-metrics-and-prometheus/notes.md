# Metrics and Prometheus — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
name + labels = one series of (time, value). Cost per series, not per event.

## Types
counter (only up, `rate()`) · gauge (up and down) · histogram (buckets + sum + count, combinable) · summary (avoid)

## Prometheus
pulls `/metrics` every 15–30 s · `up == 0` for free · Pushgateway for short jobs · two servers for availability

## PromQL rules
rate, then sum · window ≥ 4 × scrape interval · recording rules for heavy queries

## What trips people up
- Gauges reset on read lose data with two scrapers.
- Raw URLs and IDs as labels explode series.
- A histogram multiplies series by buckets + 3.
- Units: seconds and bytes, `_total` for counters.
- Requests between the last scrape and a crash are never seen.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
