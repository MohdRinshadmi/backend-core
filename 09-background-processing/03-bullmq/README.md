# Topic 03 — BullMQ

> A popular job queue for Node. It is comfortable, and has three defaults that you need to know.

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

A **restaurant kitchen with a pass**.

There is a rail for new orders (**waiting**), a clock for "serve at eight" (**delayed**), the stoves (**active**), and two trays for finished and failed dishes (**completed**, **failed**).

Each cook with a dish on the stove calls out every few seconds: "Still on it!" (**lock renewal**). If nobody calls, the head chef gives the dish to another (**stalled**).

The trap: a cook who is kneading dough with both hands, head down, forgets to call out (**blocked event loop**). They are working at full speed, and a second cook starts the same dish.

## What it is

A library that keeps jobs in **Redis**. Queue and worker are objects in your code. There is no server of its own apart from Redis. The examples use version 6, in which you install the Redis client yourself:

```bash
npm install bullmq ioredis
```

```ts
import { Queue, Worker, UnrecoverableError } from "bullmq";
const connection = { host: "localhost", port: 6379 };

// in the web process
const mails = new Queue("mails", { connection });
await mails.add("confirm", { v: 1, orderId: 42 });

// in the worker process
const worker = new Worker("mails", async (job) => {
  await sendMail(job.data, { key: `mail:${job.id}` });
}, { connection, concurrency: 20 });
worker.on("failed", (job, err) => log.error({ id: job?.id, err }));
worker.on("error", (err) => log.error(err));      // connection errors. Never leave this out
```

## The life of a job

```
add ──► waiting ──► active ──► completed
          ▲  ▲         │
          │  └ stalled ┤
          │            ├──► failed      (no attempts left)
        delayed ◄──────┘    (attempts left: after a pause)
```

Each state is a list or a sorted set in Redis. Each transition is a **Lua script**, so nobody ever sees a half-finished one. The script of this topic builds the same thing in about 70 lines.

## Three defaults to know

**1. `attempts` is 1.** Without options, the job fails for good at the first error. Set it for the whole queue:

```ts
new Queue("mails", { connection, defaultJobOptions: {
  attempts: 8,
  backoff: { type: "exponential", delay: 1000, jitter: 1 },   // jitter is 0 by default too
  removeOnComplete: { age: 86_400, count: 1000 },
  removeOnFail: { age: 14 * 86_400 },
} });
```

**2. Finished jobs stay for ever.** `removeOnComplete` and `removeOnFail` limit that. Without them, Redis fills up.

**3. Redis may throw your jobs away.** BullMQ requires `maxmemory-policy noeviction`. A Redis used as a cache with `allkeys-lru` deletes jobs when memory is short. So use **separate instances** for cache and queue, and switch on AOF, or a restart loses jobs (Module 05, Topic 03).

## Stalled jobs

A worker has a **lock** on its job for 30 seconds (`lockDuration`) and renews it halfway through. If the lock runs out, another worker gets the job. The second time (`maxStalledCount: 1`) it fails with `job stalled more than allowable limit`.

The renewal is a timer. And a timer does not run while your code is calculating. From the script, with 1,000 ms of work and a lock of 300 ms:

```
waits      started 1 ×, completed
sandboxed  started 1 ×, completed
blocks     started 2 ×, failed: job stalled more than allowable limit. 2 finished results refused
```

The blocking job was done in full, twice, and is nevertheless regarded as failed. Remedies, in this order:

1. Move the calculation to a **sandboxed processor**: hand over a file instead of a function. BullMQ starts it in a process of its own, or in a thread with `useWorkerThreads: true`.
2. Divide the work into pieces, and let the event loop breathe in between.
3. Only then raise `lockDuration`.

## Not the same job twice

```ts
await mails.add("confirm", data, { jobId: "confirm-42" });                  // no second one while the first EXISTS
await mails.add("confirm", data, { deduplication: { id: "confirm-42" } });  // … while the first is not finished
await mails.add("confirm", data, { deduplication: { id: "confirm-42", ttl: 5000 } });   // … for 5 s
```

With `jobId` it depends on when old jobs are removed. With `removeOnComplete: true` the same ID is accepted again immediately. So this saves work, but is no guarantee. The handler must still be idempotent.

## More that it can do

| | |
|---|---|
| Delay | `delay: 5000` |
| Priority | `priority: 1` before `2`. Jobs **without** one come before all |
| Speed limit | Worker option `limiter: { max: 100, duration: 1000 }`, applies to the whole queue |
| Give up at once | `throw new UnrecoverableError("…")` |
| Schedule | `queue.upsertJobScheduler("nightly", { pattern: "30 4 * * *", tz: "Europe/Berlin" }, { name: "report" })` |
| Parent and children | `FlowProducer` (Topic 08) |
| Progress | `job.updateProgress(50)` |

Older articles use `queue.add(…, { repeat })`. That was removed in version 6. Use `upsertJobScheduler`.

## Redis or Postgres?

BullMQ is built for high throughput and offers more out of the box. What you lose is the shared transaction:

```ts
await db.insertOrder(order);
await mails.add("confirm", { orderId: order.id });   // ← dies before this line: no mail
```

If that must not happen, write to an outbox and let a relay call `add`, with the outbox ID as `jobId`.

## In production

- Close cleanly: `process.on("SIGTERM", async () => { await worker.close(); process.exit(0); })`. This waits for running jobs (Topic 09).
- `concurrency` is per worker. 5 processes × 20 = 100 jobs at once. Does your database pool allow that?
- A dashboard such as Bull Board shows payloads. Put it behind a login.
- Queue names and your own `jobId` may not contain a colon.

## Common mistakes

- No `attempts`, and surprise at lost mails.
- No `error` listener on the worker.
- Cache and queue in the same Redis.
- Large `concurrency` for CPU work. One thread does not get faster from that, only stalled.

## Advantages and disadvantages

**Advantages**

- Quick to set up, with many functions.
- Very fast, also with short jobs.
- Widely used, with dashboards and good documentation.

**Disadvantages**

- One more system, which has to store data safely.
- No shared transaction with your database.
- The defaults are not suitable for production.

## When to use it, and when not

**Use it when**

- Redis is there already, and you need delays, speed limits or flows.
- Many thousand short jobs per second.

**Avoid it when**

- Losing a job would be expensive and you have Postgres. Then Topic 02 is simpler.
- Workers in many different programming languages.

## Interview questions

**What is a stalled job?** One whose lock was not renewed in time. The worker has died, or its event loop was blocked. Another worker gets the job, so it may run twice.

**Why `noeviction`?** Otherwise Redis deletes keys when memory is full, including jobs. With `noeviction`, adding fails instead, and you notice it.

## Exercises

1. `queue.add("sync", data)` without options. The partner answers 503 once. What happens?
2. Three worker processes with `concurrency: 10` use a database pool of 5 each. How many jobs work at the same time?

<details><summary>Answers</summary>

1. The job has failed for good, because `attempts` is 1.
2. 30 are active, but only 15 have a connection. The others wait for one.
</details>

## Summary

BullMQ keeps jobs in Redis and moves them between states with atomic scripts. Set attempts, backoff and removal yourself, use a Redis of its own with noeviction, and listen to errors. Locks are renewed by a timer, so CPU work belongs in a sandboxed processor. Job IDs save duplicates, but guarantee nothing. And without an outbox, a gap remains between your database and the queue.

## Quiz

1. How many attempts does a job have by default?
2. What happens to finished jobs by default?
3. Why can a busy worker lose its job?
4. Which Redis setting is required?
5. What runs first: priority 1 or no priority?

<details><summary>Quiz answers</summary>

1. One. So no retry.
2. They stay in Redis until you limit it.
3. A blocked event loop cannot renew the lock.
4. `maxmemory-policy noeviction`.
5. No priority.

</details>

## Runnable code

- [code/mini-bullmq.ts](code/mini-bullmq.ts): The life of a BullMQ job rebuilt in small, and a stalled job caused by a blocked event loop in a real thread

---

← [A Job Queue in Your Database](../02-database-job-queue/) · [Retries and Dead Letters](../04-retries-and-dead-letters/) →
