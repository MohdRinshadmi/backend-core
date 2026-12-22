# Topic 03 — Worker Threads and Cluster

> One Node process uses one core for JavaScript. Workers and processes use the rest.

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

A **restaurant** with one waiter, again.

**Workers** are helpers in the back room. The waiter hands them the 400-item bill and goes on serving. Passing it over costs something: for a bill of two items it is not worth it.

**Cluster** means opening the same restaurant several times, each with its own waiter. More guests can be served, but if you tell one waiter about your allergy, the others know nothing of it (**no shared memory**).

You employ a fixed number of helpers. Hiring and dismissing someone for each bill would be absurd (**pool**).

## Three possibilities

| | Worker thread | Cluster / several processes | Separate service or job |
|---|---|---|---|
| For | Calculations within a request | More requests per second | Long work, own scaling |
| Memory | Separate heap, buffers can be shared | Completely separate | Completely separate |
| A crash | Ends the worker | Ends one process | Others do not notice |
| Cost | some 10 MB, about 30 ms to start | A whole process | A whole service |

**Rule:** for many requests, use several *processes*. For heavy calculation, use *workers*. For anything that takes longer than the user wants to wait, use a *queue* (Module 09).

## Worker threads

```ts
import { Worker } from "node:worker_threads";
const w = new Worker(new URL("./resize.js", import.meta.url));
w.postMessage({ file });
w.on("message", (result) => …);
w.on("error", …); w.on("exit", …);
```

Every worker has its own V8 and its own event loop. No variables are shared. Data is **copied** (structured clone), which takes time with large objects.

| Passing on data | Cost | Afterwards |
|---|---|---|
| Copying | Grows with size | Both have it |
| **Transferring** an `ArrayBuffer` | Almost nothing | The sender no longer has it |
| `SharedArrayBuffer` | Nothing | Both see the same memory. Needs `Atomics` |

## Always a pool

Starting a worker for every request costs more than many calculations, and 500 requests would start 500 threads. Use a **fixed number** (about the number of cores − 1) and a **limited** queue. Ready-made: `piscina`.

## Several processes

```ts
import cluster from "node:cluster"; import os from "node:os";
if (cluster.isPrimary) {
  for (let i = 0; i < os.availableParallelism(); i++) cluster.fork();
  cluster.on("exit", (w) => { console.error("died", w.process.pid); cluster.fork(); });
} else startServer();
```

All of them listen on the same port, and the primary distributes connections in turn. In containers you usually do without this: **one process per container**, and Kubernetes starts several.

Each process has its own memory, so sessions, caches and counters in memory exist several times, each with different contents. Also, each has its own connection pool: 8 processes × 10 connections = 80 at the database.

## In production

- `os.availableParallelism()` shows what is available. In a container with a limit of 0.5 CPU, a pool of eight workers is pointless, and Node versions differ in how well they see such limits. Set the number by configuration.
- Give each task a time limit, and end the worker (`terminate()`) if it exceeds it. That is the only way to stop endless calculation.
- Replace a dead worker, and report an error for its task.

## Common mistakes

- Workers for I/O. The event loop does that better.
- A new worker for each task.
- Sending 100 MB back and forth as objects. Copying blocks the main thread.
- An unlimited queue in front of the pool.

## Advantages and disadvantages

**Advantages**

- All cores are used.
- The main thread stays free to answer.
- With several processes, a crash hits only some of the users.

**Disadvantages**

- Copying data costs time.
- Memory once more for each worker or process.
- State in memory is no longer common to all.

## When to use it, and when not

**Use it when**

- Calculations over about 10 ms that cannot be avoided.
- The CPU of one process is full while other cores are idle.

**Avoid it when**

- Waiting for databases and networks.
- Tiny tasks: sending them costs more than doing them.

## Interview questions

**Worker threads or cluster?** Workers move calculations off the main thread, within one process. Cluster multiplies the whole server for more requests.

**Can two workers change the same variable?** Not ordinary ones. Only memory in a `SharedArrayBuffer`, and then with `Atomics`, as data races are possible.

## Exercises

1. Workers, cluster, or neither: API that mainly queries Postgres and is at 100% CPU; create a thumbnail per upload; 5,000 open WebSockets that are mostly silent?
2. Eight processes with `max: 20` in the pool, and Postgres with `max_connections = 100`. What happens?

<details><summary>Answers</summary>

1. Several processes. Workers (sharp already uses its own threads) or a job. Neither.
2. Up to 160 connections are wanted, and Postgres refuses the rest. Smaller pools, or PgBouncer.
</details>

## Summary

Use several processes for more requests and worker threads for heavy calculations. Workers share no variables. Data is copied, transferred or put into shared memory. Always use a pool with a fixed size, limited queue and time limit. Nothing important may live only in the memory of one process.

## Quiz

1. What are worker threads for?
2. What happens to an ArrayBuffer that is transferred?
3. Why a pool instead of a worker per task?
4. How do you stop a worker in an endless loop?
5. What must be moved out of memory if you run several processes?

<details><summary>Quiz answers</summary>

1. Calculations that would otherwise block the event loop.
2. It moves to the other thread, and the sender can no longer use it.
3. Starting one costs time and memory, and their number would be unlimited.
4. `worker.terminate()` from outside.
5. Sessions, rate limits, caches that must agree, schedules.

</details>

## Runnable code

- [code/workers.ts](code/workers.ts): A worker pool with time limits and replacement of dead workers, transfer against copying, and shared memory with Atomics

---

← [The Event Loop](../02-event-loop/) · [Memory and Streams](../04-memory-and-streams/) →
