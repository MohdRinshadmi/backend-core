# Eviction Policies — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. By hand

1. LRU with room for 3. Access: A B C A D. What is left?
2. The same with FIFO?
3. Why does a scan of 600 items harm an LRU cache with room for 500?

## B. Build

4. Run `code/lru.ts`. What happens to both hit rates after the scan?
5. Write an LRU with your own doubly linked list.
6. Add a limit in bytes.
7. Add a TTL to the LRU.

## C. Reason

8. Evictions are rising and the hit rate is falling. What does that mean, and what can you do?
9. A Node service uses an in-process cache of 4 GB. What problems do you expect?
10. Evictions are zero, and the hit rate is 60%. Will more memory help?
