# Long Jobs — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a checkpoint?
2. Why is a long job riskier than a short one?
3. Why should you read in batches?

## Intermediate

4. How do you divide a large job?
5. How do you prevent duplicates after a crash?
6. How do you implement cancelling?

## Advanced

7. Two workers believe that they own the same job. What protects you?
8. How do you change 50 million rows without downtime?
9. How do you deal with a deploy while a job of several hours is running?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The stored state of a job from which it can continue after an interruption.

**2.** The chance of an interruption grows with the duration, and so does the work that is lost.

**3.** Memory stays small, transactions short, and there are places for checkpoints and stopping.

**4.** Into ranges or lists of independent items, one small job each, and a way of noticing that all are done.

**5.** Effect and checkpoint in one transaction, or an idempotency key per item if the effect is outside.

**6.** Set a flag, check it between batches, clean up, and report honestly what has already been done.

**7.** A token that grows with each claim, checked at each checkpoint. The old worker changes no row, and stops. Keys take care of outside effects.

**8.** Batches by primary key, short transactions, checkpoint, pauses depending on the replication lag, and code that understands both forms.

**9.** On SIGTERM finish the current batch, save and release the job. The new version continues. The checkpoint has to be readable for both versions.

</details>
