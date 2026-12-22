# Load Balancing — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Distribute by what is really open, and leave out whoever is ill.

## Layers of distribution
DNS (region) → Anycast → L4 → L7 → client-side (gRPC, service mesh)

## DNS as a balancer
Simple, but slow: clients keep addresses beyond their TTL. Good between regions, bad for single servers.

## Health
| | Liveness | Readiness |
|---|---|---|
| Checks | Does the loop still turn? | Started, warmed up, not shutting down, not overloaded |
| Database in it? | No | Only with thought: otherwise all go out at once |

## Deployment
new one starts → ready → receives traffic → old one not ready → wait → finish → stop

## What trips people up
- Balancer with 60 s keep-alive, Node with 5 s by default: occasional 502. Node's must be longer.
- A check every 30 s with three attempts means up to 90 s of errors.
- With very few requests, even "fair" algorithms are uneven.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
