# Replication and Sharding — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Routing layer
Write a client that sends writes to the primary and reads to replicas, honours read-your-writes, skips replicas that lag too far, and survives a failed one.

## 2. Live resharding
Move one logical shard between two SQLite files while writes continue. Lose nothing.

**Hint:** copy, then replay changes made meanwhile, then pause writes to that shard for a moment, and switch.

## 3. Hot keys
Generate traffic with a Zipf distribution over 100,000 keys and 8 shards. Measure the busiest shard. Try splitting hot keys.

## 4. Failover drill
Start Postgres with a replica in Docker. Kill the primary under load, promote the replica, and measure downtime and lost writes, with and without synchronous commit.
