# Consistent Hashing — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Cache client
A client for several Memcached or Redis servers: ring, virtual nodes, marking failed servers, returning without wandering back and forth.

## 2. Two opinions
Two clients have different lists for one minute. Show which errors occur when reading and writing. How would you introduce a new list safely?

**Hint:** version numbers for the list, and for a while read from the old and the new place.

## 3. Slots like Redis
16,384 slots with a table, `MOVED` answers for clients with an old table, and moving one slot while writing continues.

## 4. Maglev
Read the Maglev paper and implement its table. Compare movement and evenness with your ring.
