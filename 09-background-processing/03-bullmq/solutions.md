# BullMQ — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Its lock ran out while it was calculating. Both times its result came without a valid lock and was refused. With the second stall, the limit was exceeded.

**2.** Immediately, then 1 s, 2 s and 4 s after each failure.

**3.** An ID counts as used as long as the job exists in Redis. If it is removed on completion, nothing remembers the ID.

## B. Build

**4.** `docker run -p 6379:6379 redis` and a `Queue` with a `Worker`. `getJobCounts()` shows the states.

**5.** Use a `while` loop until the time is up, and a second worker process. The event `stalled` appears after 30 to 60 s. Then move the loop to its own file and pass the path to the `Worker`.

**6.** `limiter: { max: 10, duration: 1000 }` in both workers. Together they still do only 10 per second, as the counter is in Redis.

**7.** `const max = delay * 2 ** (n - 1); return max * 0.5 + Math.random() * max * 0.5`. So between half and the full pause.

## C. Reason

**8.** Depends on the job. With an outbox: save as usual, and the relay catches up later. Without: refuse orders, or accept that a mail is missing. In any case raise an alarm.

**9.** `removeOnComplete: { age, count }` for new jobs, and remove the old ones once with `queue.clean()`.

**10.** The process dies, or Redis is unreachable, between COMMIT and `add`. Solutions: an outbox with a relay, or a job queue in Postgres.
