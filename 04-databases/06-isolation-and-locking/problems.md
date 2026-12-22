# Isolation Levels and Locking — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Job queue
Build a queue table with `SKIP LOCKED`, retries, a visibility timeout and a dead-letter state. Show that ten workers never do the same job at once.

## 2. MVCC by hand
Implement a small in-memory store where every value has versions, and each transaction reads from its snapshot. Detect write conflicts at commit.

**Hint:** keep `createdBy` and `deletedBy` transaction IDs for each version.

## 3. Find the race
Search a project of yours for `SELECT` followed by `UPDATE` or `INSERT`. Write a test with two connections that breaks one, then fix it.

## 4. Reservation with expiry
A seat is held for ten minutes while the customer pays. Handle expiry, payment arriving at the last second, and two customers at once.
