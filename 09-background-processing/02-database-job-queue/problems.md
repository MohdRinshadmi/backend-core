# A Job Queue in Your Database — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Against a real Postgres
Port the script to Postgres with `SKIP LOCKED` and start 1, 5, 20 and 50 workers. Where does throughput stop growing, and why?

**Hint:** measure with empty handlers first, then with 20 ms of work.

## 2. Kill it
Start five worker processes and kill one at random every second, until 10,000 jobs are done. Prove from a log table that each was finished exactly once, and count how many were started twice.

## 3. Waking up
Add `LISTEN/NOTIFY` with polling as a fallback. Measure the time from commit to start. What happens if the listening connection breaks?

## 4. Days as partitions
Divide the table by day, so that cleaning up is a `DROP TABLE`. How does that get along with the unique index?
