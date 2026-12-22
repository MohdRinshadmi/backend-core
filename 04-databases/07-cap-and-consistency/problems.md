# CAP and Consistency Models — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Sloppy quorum
Simulate N=3 where writes may fail halfway: one replica has the new value, and the client was told "failed". Show that readers may see the value appear and disappear. Which rule prevents that?

## 2. Version vectors
Implement comparison (before, after, concurrent) and merging. Show a case in which last-write-wins loses data and version vectors notice.

**Hint:** A is before B if every entry of A is ≤ that of B, and one is smaller.

## 3. Leader election
Simulate Raft's election: terms, random timeouts, one vote per term. Cut the network into 2 and 3 nodes and show that only the larger side elects a leader.

## 4. Feature table
Take an app you know. List ten features with: guarantee needed, what a user would see if it were weaker, and how you would provide it.
