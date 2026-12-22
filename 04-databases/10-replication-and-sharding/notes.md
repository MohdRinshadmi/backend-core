# Replication and Sharding — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Replication: same data, many places. Sharding: different data, different places.

## Read-your-writes with lag
1. After a write, read from the primary for a few seconds.
2. Or keep the log position of the write (LSN) and use only replicas that have reached it.
3. Or send a user's own pages always to the primary.

## Failover
detect (with a quorum) → fence the old primary → promote the most advanced replica → redirect clients. Data not yet copied is lost with asynchronous replication.

## Before you shard
query tuning → bigger machine → replicas → cache → partitions → archive → separate database per function → shard

## Logical shards
`hash(key) % 1024` gives a logical shard that **never** changes. A small table maps logical shards to servers. Adding a server moves some logical shards whole.

## What trips people up
- Long queries on a replica are cancelled by incoming changes.
- A unique email across shards needs its own lookup table.
- Pagination over all shards must merge results.
- One large customer fills a shard.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
