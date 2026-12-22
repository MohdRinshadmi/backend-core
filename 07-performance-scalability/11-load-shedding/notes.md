# Load Shedding and Backpressure — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A quick "no" is better than a late "yes".

## Where limits belong
| Queue | Limit |
|---|---|
| Requests in progress | Concurrency limit |
| Connection pool | `max` and `connectionTimeoutMillis` |
| Worker pool | `maxQueue` |
| Message queue | Age, length, alarm |
| Batch in memory | Number and bytes |

## Finding the concurrency limit
Load test: raise the load until the response time bends. Requests in progress at that point × 1.2.

## Adaptive: AIMD
good → limit + 1 · bad → limit × 0.9. Like TCP.

## Degradation, prepared
1 no prefetching → 2 no recommendations → 3 older cache → 4 simplified search → 5 read only → 6 waiting room

## What trips people up
- A 503 with a 2 MB error page is not cheap.
- Shedding at the gateway *and* at the service, with unlike limits, hides the cause.
- The load balancer interprets many 503 as "ill" and takes the server out.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
