# Operating Workers — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Nobody could change the state any more. It is tried again when the lease has expired and the rescuer sets it to `ready`.

**2.** It is not broken, only too new for this worker. One of the new version can do it. Put it back with a short pause, without counting.

**3.** Capacity and arrival are the same, so nothing is left over for the backlog.

## B. Build

**4.** Five jobs may be running. Wait for all, and at the deadline hand back all that are not finished.

**5.** Store the time after each successful query, including those without a result. `Date.now() - last < 60_000 ? 200 : 503`. An empty queue is healthy.

**6.** `SELECT queue, now() - min(run_at) FROM jobs WHERE state = 'ready' AND run_at <= now() GROUP BY queue`, with the limit from the promise of the queue.

**7.** The scheduler adds `probe` with the time. The handler reports the difference as a measurement. If there is none for three minutes, raise an alarm.

## C. Reason

**8.** Arrival rate (more jobs?), duration per type (slower?), busy slots, then what the slow ones wait for: queries, partner, pool. Compare with the time of the deploy.

**9.** First ask what is still needed, and how many connections the database can stand. Backlog to a queue of its own, new jobs normally, and add workers step by step while watching the database.

**10.** Deploy 1: workers read `email ?? mail`. Deploy 2: producers write `email`. After 30 days, check that no job with `mail` is left, dead letters included. Deploy 3: remove the old one.
