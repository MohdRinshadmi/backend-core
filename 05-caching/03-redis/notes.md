# Redis — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A shared, very fast data-structure server. Let it do the work in one command.

## Choosing a structure
| Question | Structure |
|---|---|
| What is the value for X? | String |
| One field of an object? | Hash |
| Is X in the group? | Set |
| Who is in the top ten? Which jobs are due? | Sorted set |
| What happened, in order? | Stream |
| About how many different? | HyperLogLog |

## Atomic, in rising order of effort
one command → `SET NX` → `MULTI/EXEC` → Lua script

## A lock in Redis
`SET lock:x <random> NX PX 30000`. Release only if the value is still yours (Lua). It can fail when the holder pauses longer than the expiry, or during a failover. Good for "avoid double work", not for "protect money". There, use a constraint or a fencing token.

## Streams with consumer groups
`XADD` → `XREADGROUP` → work → `XACK`. Entries not confirmed stay pending, and can be taken over with `XAUTOCLAIM`.

## What trips people up
- `MULTI/EXEC` does not roll back.
- In Cluster, `MGET` over several slots fails. Use `{tags}`.
- A million keys with the same expiry cause a wave of misses.
- `maxmemory` is unlimited by default on 64-bit systems.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
