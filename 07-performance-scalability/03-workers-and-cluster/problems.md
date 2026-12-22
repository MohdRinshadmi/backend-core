# Worker Threads and Cluster — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Priorities
Extend the pool: important tasks first, but unimportant ones must not wait for ever. Add cancelling by `AbortSignal`.

## 2. Parallel sorting
Sort 10 million numbers with a `SharedArrayBuffer` and four workers. At which size is it faster than `sort()` on its own?

## 3. Restart without downtime
Replace the processes of a cluster one by one with a new version. No request may be lost, which you prove by a load test during the change.

**Hint:** Module 01, Keep-Alive, and graceful shutdown: no new connections, finish the open ones, then exit.

## 4. Sandbox
Run untrusted formulas from users in a worker with time and memory limits (`resourceLimits`). What can they still do?

**Hint:** a worker is not a security boundary. Read what `isolated-vm` or a separate process does differently.
