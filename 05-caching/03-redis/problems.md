# Redis — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Complete the mini Redis
Add hashes, lists with `BRPOP`, `SCAN`, and an append-only file that is replayed on start. Connect with the real `redis-cli`.

## 2. Sliding-window rate limiter
Build it with a sorted set in Lua, and compare accuracy and memory with a fixed window.

**Hint:** use Redis's own clock (`TIME`) in the script, so clients with wrong clocks do no harm.

## 3. Reliable queue
Use Streams with consumer groups: retries, takeover from dead workers, and a dead-letter stream after five attempts.

## 4. Break a lock
Write a worker that pauses for longer than its lock lasts (simulate a long garbage collection). Show the damage, then add fencing tokens.
