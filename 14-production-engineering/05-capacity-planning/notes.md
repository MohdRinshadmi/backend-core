# Capacity Planning — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Capacity per unit (measured) × headroom (for spikes and failures) against a forecast (with lead time).

## Rules
load test one instance, find the knee and what saturates · capacity = max throughput within the latency target · latency ∝ 1 / (1 − u) · N zones → N/(N−1) × peak · fit growth exponentially · act one lead time before running out · check every link, quotas included

## Numbers from the script
- One event loop: about 270 → 350 req/s, p99 7 → 150 ms.
- Queue: p99 92 ms at 50%, 835 ms at 95%.
- 60 instances lose 2,000 req/s with a zone down; 90 lose none.
- Linear forecast 11 months later than exponential.

## What trips people up
- Unrealistic load tests.
- Running hot to save money.
- Forgetting the database and quotas.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
