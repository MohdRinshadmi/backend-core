# Worker Threads and Cluster — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/workers.ts`. How long is the longest delay on the main thread with and without a pool?
2. Why is the plain `shared[0]++` wrong with several workers?
3. You send an object with a method to a worker. What arrives?

## B. Build

4. Write a pool with `run(task)`, fixed size and queue.
5. Add a time limit.
6. Run a server with cluster that restarts dead processes, but not endlessly.
7. Show with numbers from which size of data transferring is worth it.

## C. Reason

8. After the change to four processes, users are logged out at random. Why?
9. Your rate limit of 100 per minute suddenly allows 400. Why?
10. Workers in the API or a separate service for image processing?
