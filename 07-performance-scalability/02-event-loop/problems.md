# The Event Loop — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Find the blocker
Build a server with five routes of which one blocks under certain input. Let a colleague find it with the CPU profile and delay metrics alone.

## 2. Fair division
Several users start long calculations on the same thread. Write a scheduler that gives each a portion in turn, so that small ones finish quickly.

## 3. JSON
Compare `JSON.parse` with a streaming parser at 1, 10 and 100 MB: total time, longest block and memory.

## 4. Regex of horror
Find a pattern in a popular library or in your own code that blocks for seconds. Write a test that limits the time.

**Hint:** run the pattern in a worker, and end it after 100 ms.
