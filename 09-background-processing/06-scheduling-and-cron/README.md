# Topic 06 — Scheduling and Cron

> "Every night at half past two" sounds exact. On two nights of the year it is not.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**The school caretaker rings the bell.**

There is a timetable on the wall (**cron expression**). It says when to ring, not who does the teaching. The caretaker only rings (**scheduler**), and the teachers do the work (**workers**).

If there are two caretakers and both ring, everybody gets up twice (**two schedulers**). If the caretaker was ill in the morning, they do not ring eight times at noon to make up for it (**missed runs**).

And when the clocks change in spring, there is no half past two that night. Whoever has noted "ring at 02:30" waits in vain (**daylight saving time**).

## Cron expressions

```
┌ minute (0–59)
│ ┌ hour (0–23)
│ │ ┌ day of month (1–31)
│ │ │ ┌ month (1–12)
│ │ │ │ ┌ day of week (0–6, 0 = Sunday)
30 4 * * 1-5      Monday to Friday at 04:30
*/15 * * * *      every 15 minutes
0 9 1 * *         on the first of the month at 09:00
```

Two traps, both in the script:

- `*/40 * * * *` is **not** "every 40 minutes". It means the minutes 0 and 40, so the pauses are 40 and 20 minutes. Steps only come out even if they divide 60.
- `0 0 13 * 5` is **not** "Friday the 13th". If both day fields are restricted, it is enough for *one* to fit: each Friday and each 13th.

## The scheduler only adds jobs

```
scheduler ──(at 04:30)──► job "report 2027-01-11" ──► queue ──► worker
```

Do not do the work in the scheduler. If it only adds a job, then the work gets everything from the previous topics for free: retries, leases, dead letters, monitoring. And the scheduler is always free for the next minute.

## Several servers

You run three instances of your application, and each has `cron.schedule("30 4 * * *", sendReport)`. Customers get **three reports**.

The simplest remedy is a rule in the database:

```sql
CREATE UNIQUE INDEX ON jobs (schedule, planned_at);

INSERT INTO jobs (schedule, planned_at, type) VALUES ('report', '2027-01-11 03:30+00', 'report.build')
ON CONFLICT DO NOTHING;
```

All three try, and one succeeds. Important: the key is the **planned** time, not `now()`. Nobody has to be elected leader, and if one server is missing, another does it.

The planned time also belongs in the payload. A report that starts at 00:03 because of a full queue should still cover *yesterday*. Calculate the period from the planned time, never from the clock at the start.

## Time zones

A server runs in UTC. "Every day at 9" means for people 9 o'clock *where they are*, and that is 08:00 UTC in Berlin in winter, and 07:00 in summer. So store expression **and time zone** (`Europe/Berlin`, not `+01:00`).

Then come two special nights. From the script, `30 2 * * *` in Berlin:

| Night | Runs |
|---|---|
| Normal | 1 |
| Clocks go forward: 02:00 → 03:00 | **0**. There is no 02:30 |
| Clocks go back: 03:00 → 02:00 | **2**. There are two 02:30 |

Schedulers treat this differently: some skip, some run once, some twice. Three ways not to depend on it:

1. Technical jobs (clean-up, backup): in **UTC**.
2. Jobs for people: **not between 00:00 and 04:00** local time. 04:30 is safe in Berlin.
3. One run per day as a rule: use the **local date** as key, `('report', '2027-10-31')`.

## Missed runs

The scheduler was down from 01:00 to 07:00. What about the six hourly runs?

| Policy | Suitable for |
|---|---|
| **Skip** | "Refresh the weather" |
| **Once**, the latest | "Synchronise everything that has changed" |
| **All** | "Bill for hour X". Each run has its own period |

For this, the scheduler must store when it last looked. Classic cron does not do that: what is missed is missed.

## Overlapping

A job is planned every 5 minutes, and suddenly needs 12. Without protection, up to three run at once, make each other slower, and soon there are ten. So: **skip if the previous one is still running**. In the script, that turns 12 runs into 4.

A unique key over the running jobs does this (Topic 02). And an alarm tells you that the interval no longer fits.

## Everybody at midnight

`0 0 * * *` is the favourite of the whole world, your partners included. If 10,000 customers have a daily job, spread them: let the minute depend on the customer, `hash(customerId) % 60`. And choose crooked times like `17 4 * * *`.

## Which tool?

| | Note |
|---|---|
| **cron, systemd timers** | One server. With `Persistent=true`, systemd catches up on missed runs |
| `node-cron` and similar | In the process: runs once per instance, and forgets on restart |
| **BullMQ** `upsertJobScheduler`, **pg-boss** `schedule` | Adds jobs to the queue, once for all instances |
| **pg_cron** | Inside Postgres, good for SQL clean-up |
| **Kubernetes CronJob** | `timeZone`, `concurrencyPolicy: Forbid`, `startingDeadlineSeconds`. May start a job twice or not at all, according to its own documentation |

## In production

- The most important alarm is for what does **not** happen. Let each successful run send a sign of life, and raise an alarm if it stays away (*dead man's switch*, for example Healthchecks.io). A job that never starts writes no error.
- Make every scheduled job startable by hand, with the date as a parameter.
- Keep all schedules in one place in the repository, with the name of the person in charge.

## Common mistakes

- Cron in the web process, and then a second instance.
- "Yesterday" calculated from `new Date()` when the job runs.
- The backup job has been failing for five months, and nobody noticed.
- Setting a timer of 30 days with `setTimeout`. Over 24.8 days it overflows and fires immediately.

## Advantages and disadvantages

**Advantages**

- Regular work happens without anybody thinking of it.
- As jobs, scheduled tasks get retries and monitoring.

**Disadvantages**

- Time zones and clock changes bring special cases.
- A missing run is noticed only if you look for it.
- Load comes in peaks.

## When to use it, and when not

**Use it when**

- Reports, clean-up, synchronisation, reminders, checks that something has not happened.

**Avoid it when**

- Reacting to an event. Use the event rather than asking every minute.
- "In 30 minutes for this order": a delayed job with `run_at` is better than a cron that searches through everything.

## Interview questions

**Your application runs on five servers. How do you make sure that the nightly job runs once?** All may try, but a unique key on name and planned time lets only one add the job. The job itself is idempotent.

**What happens to a job at 02:30 when the clocks change?** In local time it does not exist in spring, and exists twice in autumn. So I plan in UTC or outside the critical hours, and use the date as a key.

## Exercises

1. What does `0 */5 * * *` mean, and what is the trap?
2. A daily report at 09:00 for customers in Berlin, stored as `0 8 * * *` UTC. What happens in April?

<details><summary>Answers</summary>

1. At 00:00, 05:00, 10:00, 15:00, 20:00, and then again at 00:00. The last pause is only 4 hours.
2. It arrives at 10:00, as Berlin is then UTC+2. Store 09:00 with the zone `Europe/Berlin`.
</details>

## Summary

A scheduler only adds jobs. A unique key of name and planned time makes several schedulers harmless, and the job calculates its period from this planned time. Store the time zone by name, and avoid the hours in which clocks change. Decide for each job what happens to missed runs and when the previous one is still running. And raise an alarm when a run does not happen.

## Quiz

1. What does `*/40` mean in the minute field?
2. Why should the scheduler not do the work itself?
3. Which key prevents double runs with several servers?
4. How often does 02:30 occur in Berlin when clocks go back?
5. How do you notice a job that never starts?

<details><summary>Quiz answers</summary>

1. Minute 0 and 40, so alternating pauses of 40 and 20 minutes.
2. As a job, the work gets retries, leases and monitoring, and the scheduler stays free.
3. Name plus planned time.
4. Twice.
5. An alarm goes off if its sign of life stays away.

</details>

## Runnable code

- [code/cron.ts](code/cron.ts): A cron parser with time zones, both clock changes, two schedulers at once, missed runs, and runs that overlap

---

← [Long Jobs](../05-long-jobs/) · [Priorities and Fairness](../07-priorities-and-fairness/) →
