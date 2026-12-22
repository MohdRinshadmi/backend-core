# BullMQ — Cheat Sheet

```ts
import { fileURLToPath } from "node:url";
import { Queue, Worker, UnrecoverableError } from "bullmq";
const connection = { host: "localhost", port: 6379 };

const mails = new Queue("mails", { connection, defaultJobOptions: {
  attempts: 8,
  backoff: { type: "exponential", delay: 1000, jitter: 1 },
  removeOnComplete: { age: 86_400, count: 1000 },
  removeOnFail: { age: 14 * 86_400 },
} });

await mails.add("confirm", { v: 1, orderId: 42 }, { deduplication: { id: "confirm-42" } });
await mails.upsertJobScheduler("nightly", { pattern: "30 4 * * *", tz: "Europe/Berlin" }, { name: "report", data: {} });

const worker = new Worker("mails", async (job, token, signal) => {
  if (!job.data.orderId) throw new UnrecoverableError("orderId missing");   // no retry
  await sendMail(job.data, { key: `mail:${job.id}`, signal });
}, { connection, concurrency: 20, limiter: { max: 100, duration: 1000 } });

worker.on("failed", (job, err) => log.error({ id: job?.id, attempt: job?.attemptsMade, err }));
worker.on("stalled", (id) => log.warn({ id }, "stalled"));
worker.on("error", (err) => log.error(err));
process.on("SIGTERM", async () => { await worker.close(); process.exit(0); });

// CPU work: in a file of its own
new Worker("videos", fileURLToPath(new URL("./encode.js", import.meta.url)), { connection, useWorkerThreads: true });

await mails.getJobCounts("waiting", "active", "delayed", "failed");
await (await mails.getJob(id))?.retry();      // from "failed" back to "waiting"
```

```
# redis.conf
maxmemory-policy noeviction
appendonly yes
```
