# BullMQ — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Lists in Redis + atomic scripts + a lock that must be renewed.

## Change these defaults
| Option | Default | Better |
|---|---|---|
| `attempts` | 1 | 5–10 |
| `backoff.jitter` | 0 | 0.5–1 |
| `removeOnComplete` | keep all | age + count |
| `removeOnFail` | keep all | 14 days |
| `concurrency` | 1 | depends on the work |
| Redis `maxmemory-policy` | depends on the host | `noeviction` |

## Stalled
`lockDuration` 30 s · renewed after half · `stalledInterval` 30 s · `maxStalledCount` 1
Cause: crash, or CPU work on the main thread.

## Double jobs
`jobId`: as long as the old job exists · `deduplication.id`: until it is finished · with `ttl`: for that time

## What trips people up
- `limiter` applies per queue across all workers, `concurrency` per worker.
- Jobs without a priority overtake those with priority 1.
- `attemptsMade` is 0 during the first attempt.
- Version 6: `ioredis` is installed separately, and `repeat` and `debounce` are gone.
- `updateProgress` is stored in Redis, but a *retry* starts the function again from the top.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
