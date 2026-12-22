# Stampedes, Hot Keys and Other Failures — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/stampede.ts`. How many loads does each version need for 100 callers?
2. 20 instances use single flight in process. How many loads at most when a key expires?
3. A key is rebuilt in 2 s and requested 500 times per second. How many requests arrive in between?

## B. Build

4. Add a timeout to the shared load, so a hanging query does not block everyone.
5. Build single flight over several processes with Redis.
6. Protect `/users/:id` against requests for random IDs.
7. Implement early refresh by chance, and simulate it with 1,000 readers.

## C. Reason

8. Why is a lock alone not a complete answer?
9. Redis restarts empty at peak time. What do you do?
10. One key gets 500,000 reads per second in Redis Cluster. Why do more nodes not help?
