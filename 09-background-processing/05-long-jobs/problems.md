# Long Jobs — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. An import that cannot be stopped
Read a CSV file with a million rows, 1,000 per transaction, with a list of faulty rows. Kill the process twenty times. In the end, the table must be exactly right.

## 2. Parallel with checkpoints
Divide the ID range into 8 parts, each with its own cursor. How do you divide if IDs are distributed unevenly?

**Hint:** `percentile_disc` or `ntile`, or simply many small ranges that workers take one after another.

## 3. Considerate
A migration that measures the replication lag and the response time after each batch, and adjusts the batch size accordingly.

## 4. Pause and continue
Besides cancelling, offer "pause". What happens to the lease, and what if nobody ever continues?
