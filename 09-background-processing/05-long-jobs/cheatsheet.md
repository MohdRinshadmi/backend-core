# Long Jobs — Cheat Sheet

```ts
async function run(job: LongJob, signal: AbortSignal) {
  for (;;) {
    if (await cancelRequested(job)) return finish(job, "cancelled");
    if (signal.aborted) return release(job);                 // SIGTERM: back to "ready", cursor stays
    const batch = await next(job.cursor, 500);
    if (!batch.length) return finish(job, "done");
    await db.tx(async (t) => {
      await apply(t, batch);                                 // effect…
      const n = await t.run("UPDATE jobs SET cursor = $1, done = done + $2, lease_until = now() + interval '1 minute' WHERE id = $3 AND token = $4",
        [batch.at(-1)!.id, batch.length, job.id, job.token]); // …checkpoint, heartbeat and fencing in one
      if (n === 0) throw new LostJob();
    });
    job.cursor = batch.at(-1)!.id;
  }
}
```

| Situation | Solution |
|---|---|
| Parts independent | Many small jobs |
| Order matters | Batches with checkpoint |
| Effect in your own database | Same transaction as the checkpoint |
| Effect outside | Key per item |
| Batch size | 5–30 s of work |
| Result is a file | Temporary name, rename at the end |
