# Workflows — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a workflow, in contrast to a job?
2. What do fan-out and fan-in mean?
3. What is a durable sleep?

## Intermediate

4. How do you connect two jobs, so that the second one is certain to run?
5. How do you recognise the end of parallel jobs correctly?
6. What is durable execution?

## Advanced

7. Why does workflow code have to be deterministic?
8. How do you change a workflow while instances are running?
9. Does an engine such as Temporal guarantee "exactly once"?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Several connected steps with a shared state. A job is one single task.

**2.** Dividing work into parallel parts, and continuing once when all are done.

**3.** The wake-up time is stored and the process ends. No worker waits, and a restart does no harm.

**4.** Mark the first as done and add the second in one transaction.

**5.** Mark each part by its ID, lock the shared row, count what is open, and add the end with a unique key.

**6.** Ordinary code whose finished steps are stored, so that after a crash it can continue by replaying.

**7.** The replay must reach the same steps in the same order. Otherwise the stored results no longer fit.

**8.** Versions: old instances keep the old code, or the code branches by the stored version. Test with recorded histories.

**9.** The result of a step is stored once. But the call itself can happen several times if the worker dies before saving. So activities must be idempotent.

</details>
