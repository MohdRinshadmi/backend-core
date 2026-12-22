# Topic 05 — Long Jobs

> A job that takes two hours will be interrupted at some point. It has to know where it was.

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

**Reading a thick book.**

You will not finish it in one go. So you use a **bookmark** (**checkpoint**). Without one, you start on page 1 every time, and with a book of 900 pages you may never reach the end.

You do not move the bookmark after each sentence, as that would be a nuisance. After each chapter is enough. If you fall asleep in the middle, you reread a few pages (**batch repeated**).

"Page 340 of 900" tells others how far you are (**progress**). And if somebody says "you can stop, I have seen the film", you want to hear that between two chapters, and not only at the end (**cancelling**).

## Why long jobs are difficult

A job of 100 ms is hardly ever interrupted. One of two hours is hit by a deploy, a crash or a lost connection sooner or later. If it starts from the beginning each time, it has either **double effects** or **never ends**.

And as long as it runs, it occupies a worker.

## First choice: no long jobs

Divide it. One job finds the recipients and creates many small ones:

```
newsletter 7 ──► batch 1 (1–1000)  ──► done
             ──► batch 2 (1001–2000) ──► error, only this one again
             ──► batch 3 …
```

Many workers run in parallel, errors concern only one part, and each part is short. How to notice that all are done is in Topic 08.

This does not work if the order matters, or if the next step depends on the previous one. Then you need checkpoints.

## Checkpoints

Work in batches, and store after each how far you are:

```ts
let { cursor } = job;
for (;;) {
  const batch = await db.query("SELECT id, email FROM people WHERE id > $1 AND subscribed ORDER BY id LIMIT 500", [cursor]);
  if (!batch.length) break;
  for (const p of batch) await provider.send(p.email, { key: `newsletter-7:${p.id}` });
  cursor = batch.at(-1)!.id;
  await saveCheckpoint(job, cursor);          // this is where it continues after a crash
}
```

The script lets the worker die at every single point, with 20 people and batches of 5:

| | Worst case |
|---|---|
| Start again from the top | 20 duplicate mails |
| Checkpoint per batch | 5 duplicates: the one open batch |
| Checkpoint **and key per person** | 0 |

The checkpoint limits the damage, and the idempotency key removes it. Nobody is missed in any case, because the checkpoint is saved **after** the work. In the opposite order, a crash would skip people.

If the effect is in your own database, write it **in the same transaction** as the checkpoint. Then nothing is ever done twice, even without a key.

**How big is a batch?** As big as what you are willing to repeat, and short enough to stop in time: 5–30 seconds is a good measure.

## The cursor

`OFFSET 500` counts rows from the beginning. If somebody in the first batch unsubscribes meanwhile, all the others move up by one, and the next batch **skips a person**. In the script it is person 6.

`WHERE id > $last ORDER BY id LIMIT 500` continues after a fixed point and is faster too (Module 03, Topic 03). It needs a column that is unique and does not change.

Decide what applies to new entries: do those who sign up during sending get the newsletter? If not, store the highest ID at the start, or the whole list.

## Progress

Store `done` and `total` with the checkpoint. So it costs no additional write. Show the user "12,000 of 40,000", and a time only if it is reasonably correct.

Progress is also the best **sign of life** for you. A job with a heartbeat but no progress for 10 minutes hangs.

## Cancelling

You cannot safely stop a running function from outside. You can only **ask**:

1. The user presses "Cancel". The API sets `cancel_requested = true`, and the interface shows "is being cancelled".
2. The worker looks at it between two batches, cleans up and sets the state `cancelled`.

What has been done stays done. Ten mails that are out do not come back. If the rest has to be undone, you need compensation (Module 06, Topic 09).

Within a batch an `AbortSignal` helps, for example to break off a download.

## Two workers on one job

Worker A hangs for a minute, and loses its lease. B takes over from the last checkpoint. Then A wakes up and continues too.

So the checkpoint asks at the same time whether the job is still its own:

```sql
UPDATE jobs SET cursor = $1 WHERE id = $2 AND token = $3;   -- 0 rows: stop immediately
```

A does at most one more batch, and the key makes it harmless.

## In production

- Let deploys interrupt long jobs. On SIGTERM: finish the batch, save, release the job (Topic 09). Then nobody has to wait two hours with a deploy.
- Never hold a transaction over the whole job. One per batch.
- Give the database a rest between batches if need be, for example when replication falls behind.
- Write results to a temporary file, and rename it at the end. Then nobody downloads half an export.
- Put long jobs in a queue of their own, or they block the short ones (Topic 07).

## Common mistakes

- Loading all 2 million rows into memory first. Read in batches or as a stream (Module 07, Topic 04).
- The checkpoint only in memory or in the log.
- Saving the checkpoint *before* the work.
- A progress bar that runs to 99% in ten seconds, and then stands still for an hour.

## Advantages and disadvantages

**Advantages**

- A crash or deploy costs seconds, not hours.
- Users see progress, and can cancel.
- Every batch is a small, understandable unit.

**Disadvantages**

- More code than a simple loop.
- The state has to be designed, and migrated with changes.
- Between batches, others can see half-finished results.

## When to use it, and when not

**Use it when**

- Checkpoints: imports, exports, migrations, mass mails, anything over a minute.

**Avoid it when**

- The job takes seconds. Starting again is simpler.
- It can be divided into independent parts. Then do that.

## Interview questions

**How do you make a two-hour job safe against crashes?** Batches with a stored cursor, saved after the work or in the same transaction, idempotent effects, and a token on each save. If the parts are independent, I make many small jobs instead.

**How do you cancel a running job?** With a flag that the worker checks between batches. Killing it would leave an unknown state.

## Exercises

1. A batch has 500 mails at 20 ms each, one after another. How many duplicates are possible without a key, and how long does stopping take?
2. Why is the checkpoint saved after the batch and not before?

<details><summary>Answers</summary>

1. Up to 500, and up to 10 s.
2. After a crash, a batch saved before would count as done, although it was not. Those people would get nothing.
</details>

## Summary

Divide long work into many small jobs if you can. If not, work in batches, and store the cursor after each, in the same transaction as the effect if possible. Keys per item make repetition harmless. Use an ID as a cursor, not OFFSET. Check between batches whether somebody wants to cancel, and whether the job is still yours. Show progress, which is also your sign of life.

## Quiz

1. What does a checkpoint limit, and what does it not prevent?
2. Why is `OFFSET` unsuitable as a cursor?
3. How is a job cancelled?
4. What happens if a checkpoint changes 0 rows?
5. What is the first choice for a job of two hours?

<details><summary>Quiz answers</summary>

1. It limits the repetition to one batch, but within that batch effects can happen twice.
2. Rows that disappear shift all later ones, and some are skipped.
3. By a flag that the worker checks between two batches.
4. The job belongs to another worker. Stop.
5. To divide it into many small jobs.

</details>

## Runnable code

- [code/newsletter.ts](code/newsletter.ts): A newsletter that dies at every possible point, OFFSET against keyset, progress, cancelling, and two workers on one job

---

← [Retries and Dead Letters](../04-retries-and-dead-letters/) · [Scheduling and Cron](../06-scheduling-and-cron/) →
