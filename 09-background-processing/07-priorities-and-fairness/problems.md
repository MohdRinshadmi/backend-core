# Priorities and Fairness — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Fair in the database
Implement "in turn" with a table per customer and `SKIP LOCKED`. 20 workers, 1,000 customers. How do you avoid all workers fighting over the same row?

## 2. Shuffle sharding
Ten queues, each customer in two of them. Calculate and simulate: how many customers share both queues with the big one? And how many with 100 queues?

## 3. Deadlines instead of priorities
Each job has a time by which it should have started. Always take the one with the nearest deadline (*earliest deadline first*). When does this work better than priorities, and what happens under overload?

## 4. Adaptive concurrency
Let a worker adjust its concurrency itself: raise it slowly while throughput grows, and cut it when latency rises.

**Hint:** AIMD from Module 07, Topic 11.
