# Load Shedding and Backpressure — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/shedding.ts`. What happens to goodput at 130% load without a limit, and why?
2. How long does each variant take to recover after the peak?
3. Where are the queues in a Node service with Postgres?

## B. Build

4. Write a concurrency limit with a short queue and a maximum waiting time.
5. Add priorities.
6. Throw away work nobody is waiting for any more.
7. Draw goodput against load from 50% to 300% for your service.

## C. Reason

8. At an online shop, everything is overloaded at the start of a sale. Which three switches would you like to have?
9. "We cannot refuse requests, customers would be annoyed." Your answer?
10. A queue of jobs has grown to three hours. Newest first, or oldest first?
