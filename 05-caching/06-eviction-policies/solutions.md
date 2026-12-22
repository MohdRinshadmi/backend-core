# Eviction Policies — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. By hand

**1.** A, C, D. B was used longest ago when D arrived.

**2.** B, C, D. A was first in, although it was used again.

**3.** Each new item pushes out an older one. After 500 of them nothing useful remains.

## B. Build

**4.** LRU falls sharply, because the scan has replaced its contents. LFU keeps its favourites, as items seen once are the first to go.

**5.** A `Map` from key to node, plus two sentinel nodes `head` and `tail`. `get` unlinks the node and puts it behind `head`. When full, remove `tail.prev` from the list and the map.

**6.** Keep a running total. After storing, evict in a loop while `bytes > max`. Refuse values larger than the whole limit.

**7.** Store `expiresAt` with the value. On `get`, delete it and report a miss if it has passed. No timer is needed, since eviction removes forgotten entries.

## C. Reason

**8.** The cache is smaller than the set of items in use. Add memory, store smaller values, cache fewer kinds of things, or use a better policy.

**9.** Long garbage collection pauses, an empty cache at each deploy, and the same data in every instance. Use Redis, and keep only a small cache in process.

**10.** No. Nothing is being pushed out. Look at TTLs that are too short, keys that are too specific, or traffic that does not repeat.
