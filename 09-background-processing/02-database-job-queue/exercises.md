# A Job Queue in Your Database — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/db-queue.ts`. Why does worker A's `finish` return `false`?
2. Why may a transaction not stay open during the job?
3. Which of the two indexes would you need even without speed in mind?

## B. Build

4. Extend `Queue` with `fail(job, error, pause)`, including the state `dead` after five attempts.
5. Let `rescue` declare jobs `dead` that have lost their worker five times.
6. Claim ten jobs at once. What must the heartbeat do now?
7. Write the clean-up of finished jobs in batches.

## C. Reason

8. "Rebuild the search entry of product 7" is a unique job. While it runs, the product changes again. What goes wrong, and what helps?
9. The table has 40 million finished rows, and claiming has become slow in spite of the index. What do you look at?
10. Your team wants Kafka for 20 mails a minute. What do you say?
