# Consistent Hashing — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Hash the servers too, not only the keys.

## Comparison
| | Move when +1 | Evenness | Search |
|---|---|---|---|
| Modulo | n/(n+1) | Very good | O(1) |
| Ring, 1 point | about 1/(n+1), varies a lot | Bad | O(log n) |
| Ring, 150 points | about 1/(n+1) | about ±10 to 15% | O(log(150 n)) |
| Rendezvous | 1/(n+1) | Very good | O(n) |
| Fixed slots | As you decide | As you decide | O(1) |

## Finding
Sorted array of the points, then binary search for the first point ≥ hash. Past the end, start again at 0.

## Where it is found
Memcached clients (ketama), Cassandra, DynamoDB, Discord (rooms to servers), CDN, Envoy (`ring_hash`, `maglev`)

## What trips people up
- A server's *name* must stay the same after a restart. Otherwise it takes other places on the ring.
- After removal and return, old values may still be on the server. Give cached values an expiry.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
