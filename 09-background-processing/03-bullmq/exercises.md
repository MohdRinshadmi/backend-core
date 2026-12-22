# BullMQ — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/mini-bullmq.ts`. Why is the blocking job "failed", although its work was done twice?
2. With `attempts: 4` and `backoff: { type: "exponential", delay: 1000 }`: when do the attempts take place?
3. Why does `jobId` behave differently depending on `removeOnComplete`?

## B. Build

4. Start Redis in Docker and rebuild part 1 of the script with the real BullMQ.
5. Write an encoder that blocks for 60 s. Produce a stalled job, then fix it with a sandboxed processor.
6. Add a speed limit of 10 jobs per second, and check it with two worker processes.
7. Add jitter to the script's backoff, as BullMQ does with `jitter: 0.5`.

## C. Reason

8. Redis is full. `noeviction` is set, and `add` throws an error. What should your web server do?
9. The dashboard shows 200,000 completed jobs, and Redis needs 3 GB. What do you change?
10. Orders are in Postgres, jobs in Redis. Twice a month a confirmation mail is missing. Explain why, and name two solutions.
