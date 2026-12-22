# Message Queues — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** It is refused. Its time had run out, and the message had been given to another worker. Only the newest delivery may acknowledge.

**2.** At most once. If the worker dies in between, the job is lost.

**3.** 200 × 0.05 = 10, plus headroom.

## B. Build

**4.** `UPDATE … SET visible_at = now + ms WHERE id = ? AND attempts = ?`. If no row changes, the job has been given to someone else, so stop working.

**5.** A column `priority`, and `ORDER BY priority DESC, visible_at`. Consider that low ones may starve, so raise their priority with age.

**6.** `visible_at = now + 3 days` when sending. Check in the handler whether the reminder is still needed.

**7.** On SIGTERM: stop receiving, wait for running jobs with a limit shorter than the platform's kill time, and then close connections. What is unfinished comes back by itself.

## C. Reason

**8.** The data may be old: a changed address, a deleted user. Send the ID and load the current state, unless you need the old one on purpose.

**9.** No. Work arrives faster than it is done. Add workers, make the job faster, or accept less.

**10.** Whether jobs are queued before the transaction commits, or whether the customers were deleted. Then repair and send them again.
