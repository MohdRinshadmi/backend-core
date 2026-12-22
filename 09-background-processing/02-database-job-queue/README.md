# Topic 02 — A Job Queue in Your Database

> Your database already knows transactions, locks and backups. For most applications it is the best first job queue.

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

The **job board in a workshop**.

Each job is a card on the board. Whoever takes one puts their **name tag** on it in the same movement (**atomic claim**). If you first read the card, fetch your tag and then come back, a colleague may have started (**race**).

If a tag is already on it, you do not stand and wait. You take the next free card (**SKIP LOCKED**).

Every half hour you turn your tag over to show that you are still at it (**heartbeat**). A tag that nobody has turned for an hour is removed, and the job is free again (**expired lease**). If you then come back from a very long lunch, the card carries another name, and your result no longer counts (**fencing**).

## Why in the database?

Because the job and the data belong to the same **transaction**:

```sql
BEGIN;
INSERT INTO orders …;
INSERT INTO jobs (type, payload) VALUES ('mail.confirm', '{"v":1,"orderId":42}');
COMMIT;          -- both or neither
```

With Redis or a broker, you have two systems and the dual write problem from Module 06, Topic 08. Here it does not exist. In fact, a jobs table *is* an outbox whose rows are worked off directly.

## The table

```sql
CREATE TABLE jobs (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type        text        NOT NULL,
  payload     jsonb       NOT NULL DEFAULT '{}',
  state       text        NOT NULL DEFAULT 'ready' CHECK (state IN ('ready', 'running', 'done', 'dead')),
  run_at      timestamptz NOT NULL DEFAULT now(),     -- later than now = delayed
  attempts    int         NOT NULL DEFAULT 0,
  lease_until timestamptz,
  unique_key  text,
  last_error  text
);
CREATE INDEX jobs_ready ON jobs (run_at, id) WHERE state = 'ready';
CREATE UNIQUE INDEX jobs_unique ON jobs (unique_key) WHERE state IN ('ready', 'running');
```

The first index is **partial**: it contains only jobs still to be done. It stays small, even with ten million finished rows.

## Claiming a job

```sql
UPDATE jobs SET state = 'running', attempts = attempts + 1, lease_until = now() + interval '30 seconds'
WHERE id = (
  SELECT id FROM jobs WHERE state = 'ready' AND run_at <= now()
  ORDER BY run_at, id LIMIT 1
  FOR UPDATE SKIP LOCKED
) RETURNING *;
```

- **One statement**, not `SELECT` and then `UPDATE`. In the script, two workers that look first both get job 1.
- **`SKIP LOCKED`**: 20 workers take 20 different rows, rather than all waiting for the first.
- The statement commits at once. The transaction does **not** stay open during the work. Open transactions lasting minutes keep `VACUUM` from cleaning up.

Four threads in the script work off 400 jobs in exactly 400 runs.

## Lease and heartbeat

A worker that dies cannot report it. So every claim is only **borrowed**:

1. `lease_until = now() + 30 s`.
2. While working, the worker extends it every 10 s (**heartbeat**).
3. A **rescuer** looks regularly for `running` jobs with an expired lease, and sets them back to `ready`.

A fixed visibility timeout has to be longer than the longest job. With a heartbeat, 30 seconds are enough for a job that takes hours, and a crash is noticed after 30 seconds.

But: "no heartbeat" does not prove that the worker is dead. It may only have been slow. So it must check on finishing whether the job is still its own:

```sql
UPDATE jobs SET state = 'done' WHERE id = $1 AND attempts = $2 AND state = 'running';
-- 0 rows? Somebody else has it. Throw away your result.
```

`attempts` serves as a **fencing token** here: it grows with every claim, so only the newest owner fits. This protects your table. Effects outside, such as a mail, still need an idempotency key.

A job that kills its worker each time (out of memory) never reports an error. So the rescuer must look at `attempts` too, and declare it `dead` after the last one.

## Unique jobs

An impatient customer clicks five times on "Create report". The partial unique index permits only one job per `unique_key` that is waiting or running:

```sql
INSERT INTO jobs (type, unique_key) VALUES ('report.build', 'report:ada:2027-01') ON CONFLICT DO NOTHING;
```

Careful: while a job is *running*, a new request is refused as well. For "rebuild the search index" that is wrong, since the running job may already have read the old data. Then restrict the index to `state = 'ready'`.

## Polling and notifying

Workers ask every second or so. With an index, that costs next to nothing. For an immediate start, `NOTIFY` wakes up the workers:

```sql
LISTEN jobs;  -- worker, needs its own permanent connection
NOTIFY jobs;  -- in the transaction that adds the job, sent on COMMIT
```

Keep polling as well. Notifications are lost if nobody is listening at that moment, and delayed jobs trigger none. `LISTEN` does not work through PgBouncer in transaction mode.

## How far does it go?

Usually thousands of jobs per second, depending on hardware and job. That is enough for nearly everyone. The limits come from the many changes:

- Each job is written at least three times, and leaves dead rows. Set autovacuum more aggressively for this table.
- **Delete finished jobs** after some days, in batches. Or divide the table by day and drop whole partitions.
- Claim in **batches** (`LIMIT 20`) if jobs are very short.

## In production

- Don't write the hundredth queue yourself. **Graphile Worker** and **pg-boss** for Node do exactly this, and have met the special cases. Both can add a job inside the transaction of your own data.
- Check with `EXPLAIN` that the claim uses the partial index.
- Put workers in a pool of their own with few connections.

## Common mistakes

- Keeping the claim's transaction open for the whole job.
- `ORDER BY random()` or no partial index. It is fast on the first day and slow after a million rows.
- A lease without a check on finishing. Then the slow worker overwrites the result of the new one.
- Keeping finished jobs for ever "for the statistics".

## Advantages and disadvantages

**Advantages**

- Job and data in one transaction, without an outbox.
- No new system, and the jobs are in the backup.
- You can look at and repair jobs with SQL.

**Disadvantages**

- Load on the database that everything depends on.
- Cleaning up is your task.
- Tens of thousands of jobs per second are better in something else.

## When to use it, and when not

**Use it when**

- You have Postgres and up to some thousand jobs per second.
- Losing a job would be bad.

**Avoid it when**

- The database is already at its limit.
- Many systems need the same message: use a log (Module 06, Topic 06).

## Interview questions

**What does `SKIP LOCKED` do?** Rows that another transaction has locked are skipped, not waited for. So many workers can take jobs at the same time, each a different one.

**Why a heartbeat and not simply a long timeout?** A long timeout means a long wait after a crash. With a heartbeat the lease can be short, however long the job takes.

## Exercises

1. The lease is 30 s, the heartbeat comes every 25 s. What can go wrong?
2. Two workers both run `SELECT … WHERE state = 'ready' LIMIT 1`, then `UPDATE … WHERE id = $1`. What happens?

<details><summary>Answers</summary>

1. A single late heartbeat is enough to lose the job. Choose a third of the lease or less.
2. Both can read the same row, and both do the job. Claim and mark in one statement.
</details>

## Summary

A jobs table gives you job and data in one transaction. Claim with one UPDATE and SKIP LOCKED, and commit at once. A short lease with a heartbeat finds dead workers, and a token on finishing keeps slow ones from doing damage. Unique keys prevent double orders, a partial index keeps claiming fast, and finished jobs must be deleted. Use Graphile Worker or pg-boss before writing your own.

## Quiz

1. Why is no outbox needed here?
2. What does the partial index contain?
3. What is a lease?
4. What does the check of `attempts` on finishing protect against?
5. Why keep polling in spite of `LISTEN/NOTIFY`?

<details><summary>Quiz answers</summary>

1. The job is written in the same transaction as the data.
2. Only jobs that still have to be done.
3. A claim with an end. Whoever does not extend it loses the job.
4. Against a slow worker finishing a job that somebody else has taken over.
5. Notifications can be missed, and delayed jobs do not send one.

</details>

## Runnable code

- [code/db-queue.ts](code/db-queue.ts): A jobs table with atomic claims, unique jobs, leases with heartbeat and fencing, worked off by four real threads

---

← [Background Jobs](../01-background-jobs/) · [BullMQ](../03-bullmq/) →
