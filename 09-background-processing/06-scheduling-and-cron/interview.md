# Scheduling and Cron — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What do the five fields of a cron expression mean?
2. What does `*/15` mean?
3. Why should a scheduler add jobs rather than do the work?

## Intermediate

4. How do you run a job once, although several instances are running?
5. How do you deal with missed runs?
6. What happens to scheduled jobs when clocks change?

## Advanced

7. How do you prevent overlapping runs?
8. How would you build schedules for a million customers?
9. How do you monitor scheduled jobs?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Minute, hour, day of the month, month, day of the week.

**2.** Every value that is divisible by 15, starting with 0: 0, 15, 30, 45.

**3.** The work then gets retries, leases, limits and monitoring, and a long job does not delay the next plan.

**4.** A unique key on name and planned time. All try, one wins. In addition the job is idempotent.

**5.** Decide per job: skip, run once, or make up for all. For that, the last time looked at must be stored.

**6.** A local time can be missing or come twice. Plan in UTC, avoid the critical hour, or use the local date as a key.

**7.** Skip if the previous one is still running, through a unique key or lock with a lease. And report it, since the interval is too short.

**8.** A table with `next_run_at` and an index. Several schedulers fetch due rows in batches with `SKIP LOCKED`, add a job and calculate the next time in one transaction. Minutes are spread by a hash.

**9.** By the absence of success: a sign of life after each run with a deadline. Also the duration, and a check of the result.

</details>
