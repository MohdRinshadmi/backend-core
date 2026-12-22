# Operating Workers — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/worker.ts`. Why is job 1 `running` after being killed, and when will it be tried again?
2. Why may the old worker not declare a v2 job dead?
3. 40 workers for 40 busy slots. Why is the backlog never cleared?

## B. Build

4. Extend the worker in the script to a concurrency of 5. What changes in the shutdown?
5. Write `/healthz` for a worker: healthy only if the queue was asked successfully in the last 60 s.
6. Write the query for the age of the oldest job per queue, and an alarm for each with its own limit.
7. Build a test job that runs through every queue once a minute and records the time it took.

## C. Reason

8. Since the last deploy, the age has been rising slowly, but there are no errors. What do you look at, in which order?
9. After an outage, 2 million jobs are waiting. Your boss says: "Start 500 workers." What do you answer?
10. You want to rename `payload.mail` to `payload.email`. Delayed jobs exist for up to 30 days. Write the plan.
