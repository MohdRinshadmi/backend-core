# ORMs, N+1 and Connection Pools — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Query builder
Write a small typed builder: `from("users").where("age", ">", 18).limit(10)`. It must produce parameterised SQL, and wrong column names must not compile.

## 2. Finish the pool
Add idle timeout, maximum lifetime, a health check before lending, statistics and a clean shutdown that waits for borrowed connections.

## 3. Leak detector
Record a stack trace on every acquire, and print it when a connection is held for more than five seconds.

**Hint:** `new Error().stack`, and turn it on only when needed: it costs time.

## 4. Find the best pool size
Load a database with pools of 2, 5, 10, 20, 50 and 100. Draw throughput and p99 latency. Where is the bend, and why?
