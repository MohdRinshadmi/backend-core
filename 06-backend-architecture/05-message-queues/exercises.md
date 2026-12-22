# Message Queues — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/queue.ts`. What happens to the slow worker's ack, and why?
2. At least once or at most once: ack first, then work?
3. 200 messages per second, each takes 50 ms. How many must be processed in parallel?

## B. Build

4. Add `extend(receipt, ms)` for long jobs.
5. Add priorities to the script.
6. Build delayed messages: "send a reminder in three days".
7. Write the shutdown of a worker.

## C. Reason

8. A message contains the whole user object. The worker runs ten minutes later. What can be wrong?
9. The queue grows by 100 messages a minute, all day. Does a bigger queue help?
10. The DLQ contains 4,000 messages with "customer not found". What do you check?
