# Eviction Policies — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does LRU stand for, and what does it do?
2. LRU or LFU?
3. Why does a cache need a limit?

## Intermediate

4. Implement an LRU cache with O(1) operations.
5. How does Redis approximate LRU?
6. What is cache pollution?

## Advanced

7. How does W-TinyLFU work?
8. How would you size and tune an in-process cache?
9. Why might an approximate policy be better than an exact one?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Least recently used. It removes the entry that has not been used for the longest time.

**2.** LRU looks at the last use, LFU at the number of uses.

**3.** Memory is finite. Without a limit the process is killed in the end.

**4.** Hash map plus doubly linked list. In JavaScript, a `Map` with delete and insert again does the same.

**5.** It stores an access time per key, samples a few keys and evicts the oldest among them.

**6.** Entries that will never be read again push out useful ones, for instance during a scan.

**7.** A small window takes in new items. An item moves to the main area only if a compact frequency sketch says that it is used more than the one it would replace.

**8.** Limit bytes, record hits, misses and evictions, replay real traffic for several sizes, and watch garbage collection.

**9.** Less memory per entry and fewer locks, at almost the same hit rate.

</details>
