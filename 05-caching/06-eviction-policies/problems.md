# Eviction Policies — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Compare on real data
Feed an access log through FIFO, LRU, LFU and segmented LRU at several sizes. Draw hit rate against size.

## 2. The best possible
Implement Belady's algorithm: evict the item whose next use is furthest away. It needs to know the future, so it can only be used on recorded traffic. How close do the real policies come?

## 3. Constant-time LFU
Implement `get` and `set` in O(1).

**Hint:** one linked list per frequency, and a pointer to the lowest one.

## 4. Adaptive
Combine a trial area and a protected area, and let their sizes adjust to the traffic. Test with steady traffic, a scan, and a sudden change of favourites.
