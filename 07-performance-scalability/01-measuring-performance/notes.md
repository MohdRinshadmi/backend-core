# Measuring Performance — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Goal → measure → largest part → one change → measure.

## Percentile
Sort, then take the value at position `ceil(p × n)`. p50 of 10 values is the 5th.

## Formulas
| Name | Formula |
|---|---|
| Little | `L = λ × W` |
| Waiting (one server) | `W = S / (1 − ρ)` |
| Amdahl | `speed-up = 1 / ((1 − p) + p / s)` |
| At least one slow | `1 − (1 − q)ⁿ` |

## USE and RED
- **USE**, for resources (CPU, disk, pool): Utilisation, Saturation, Errors.
- **RED**, for services: Rate, Errors, Duration.

## Orders of magnitude
Memory 100 ns · SSD 0.1 ms · network in a data centre 0.5 ms · indexed query 1 ms · Europe to US and back 90 ms

## What trips people up
- p99 from 50 samples is just the slowest one.
- Node warms up: the first seconds are slower, since the JIT has not yet compiled.
- The server's own measurement does not include the time a request waits before your code starts.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
