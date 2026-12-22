# Redis — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Choose the structure

1. Unique visitors today, exactly, for 10,000 users. And roughly, for 100 million?
2. The last ten products a user viewed, each once, newest first.
3. Jobs to be run at a given time.

## B. Build

4. Run `code/mini-redis.ts`. Why do 100 calls of GET + SET count to 1, and 100 INCR to 100?
5. Add `HSET`, `HGET` and `HINCRBY` to the script.
6. Write a rate limit of 100 requests per minute and user.
7. Delete all keys that begin with `tmp:` on a live system.

## C. Reason

8. Latency jumps from 1 ms to 400 ms every few minutes. Where do you look?
9. A queue shares an instance with a cache, and the policy is `allkeys-lru`. What may happen?
10. A lock expires while its holder is still working. Then what?
