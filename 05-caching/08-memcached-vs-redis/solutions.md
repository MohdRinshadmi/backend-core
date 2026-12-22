# Memcached vs Redis — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Choose

**1.** Either; Redis with a sorted set; Redis with persistence; Redis with counters or scripts.

**2.** Neither. An LRU in process memory is far faster, and one system less.

**3.** Its commands run on many threads. One Redis process runs them on one, so you would need several processes.

## B. Build

**4.** The writer's delete cancels the token. The reader's `set` with that token is refused.

**5.** About 90% with `hash % N`, about 10% with rendezvous hashing.

**6.** The text protocol over TCP: `set key 0 60 5\r\nhello\r\n` gives `STORED`. Read until `END\r\n` after a `get`.

**7.** A Lua script for `get`: on a miss, `SET lease:key token NX PX 10000`, and return the token if it was set. A second one for `set`: store only if the token matches. `DEL` removes key and lease.

## C. Reason

**8.** Everyone whose session was stored there is logged out. Use Redis with persistence, or keep sessions in the database.

**9.** The memory belongs to the class for small chunks. The class for 2 KB has little room and evicts all the time, until Memcached rebalances the slabs.

**10.** Measure. One Redis process handles on the order of 100,000 simple commands per second, and many more with pipelining. Most applications never come near this.
