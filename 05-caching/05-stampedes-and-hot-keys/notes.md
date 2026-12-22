# Stampedes, Hot Keys and Other Failures — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One popular miss must cause one load, not a thousand.

## The four failures
| Name | Cause | Answer |
|---|---|---|
| Stampede | One hot key expires | Single flight, stale value |
| Avalanche | Many keys expire together | Jitter, warm-up, concurrency limit |
| Penetration | Keys that do not exist | Cache "not found", check IDs, Bloom filter |
| Hot key | Huge traffic on one key | Process cache, copies |

## Soft and hard expiry
`fresh → (soft) → stale but usable, refresh in background → (hard) → must load`

## Early refresh by chance
Each reader refreshes before expiry with a probability that rises as the end comes near: `now − delta × beta × ln(random) ≥ expiry`, where `delta` is the time the last load took. No lock needed.

## Across instances
Single flight per process means at most one load per instance. For 20 instances that is usually fine. Use a Redis lock (`SET NX PX`) only for very expensive loads.

## What trips people up
- Single flight that remembers a **failure** for ever.
- A hanging load: everyone waits for it. Add a timeout.
- Sharing one flight between users with different rights.
- A background refresh whose error is never handled.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
