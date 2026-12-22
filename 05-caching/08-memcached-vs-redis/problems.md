# Memcached vs Redis — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Memcached server
Write one with the text protocol: `get`, `set`, `delete`, `incr`, `gets`, `cas`, and TTL. Check it with a ready-made client library.

## 2. Slab allocator
Simulate classes with a growth factor of 1.25. Feed in values of different sizes, measure waste, then change the size distribution and watch the evictions.

## 3. Client-side sharding
Write a client for five servers with rendezvous hashing, timeouts, and marking of dead servers. What happens to keys while a server comes and goes?

**Hint:** after it returns, it may hold old values that were deleted elsewhere in the meantime.

## 4. Fair benchmark
Compare Redis and Memcached with your own value sizes and read-write mix. Write down everything that could distort the result.
