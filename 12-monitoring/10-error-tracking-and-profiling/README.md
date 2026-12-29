# Topic 10 — Error Tracking and Profiling

> Metrics tell you something is wrong. Error tracking tells you which bug, since which release, for how many users. Profiling tells you which line of code is eating the CPU, blocking the event loop or leaking memory.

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
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A hospital.**

The **front desk** (error tracking) sees thousands of visits a week. It groups them by diagnosis, not by how each patient described the pain. It notices which illnesses are new this week, and which came back after being marked cured. It ranks them by how many people are sick, not by how often one person keeps calling.

The **scanner** (the profiler) shows which organ is working too hard. And the **waiting room** (the event loop) has a single counter: one patient who takes 30 minutes there makes everyone behind them wait.

## The problem

Your dashboards show errors at 2% and p99 latency rising. Now you need to know:

- **Which bugs?** Logs have 50,000 error lines, all slightly different.
- **Why slow?** The trace says "200 ms in `handleReport`". Which part of it?
- **Why is memory growing** until the pod is OOMKilled every night?

Error trackers and profilers answer these from production, where the real problems are.

## Error tracking

An error tracker (Sentry, Bugsnag, Rollbar, Honeybadger, or open-source GlitchTip) receives each exception with its context:

| Field | Why |
|---|---|
| Stack trace, with source maps | Points at the TypeScript line, not the compiled JavaScript |
| Release and environment | "Started in 1.5.0", "only in production" |
| User ID (hashed), request, tags | How many users, which route, which tenant |
| Breadcrumbs | The last logs, queries and clicks before the error |
| `trace_id` | Jumps to the trace and the logs (Topics 02 and 07) |

### Grouping

The tracker turns thousands of **events** into a few **issues**. From the script, 895 events from 4 real bugs:

| Grouping | Issues |
|---|---|
| By raw message | **564** (every user ID and timeout makes a new message) |
| By message with numbers removed | 3: two **different** bugs with the same TypeError message merged |
| **By fingerprint**: type + normalized message + top in-app frames | **4**, one per bug |

The fingerprint leaves out line numbers, so the same bug stays one issue when the file changes. It leaves out frames from `node_modules` and Node itself, which are the same for many bugs.

### Issues across releases

From the script:

| Issue | Thrown in | Events | Users | Status |
|---|---|---|---|---|
| Error: timeout after `<n>`ms calling payments | callPayments | 262 | 170 | ongoing |
| TypeError: … reading 'price' | priceCart | 79 | 71 | **regressed in 1.5.0** |
| TypeError: … reading 'price' | applyCoupon | 65 | 59 | **new in 1.5.0** |
| NotFoundError: User `<n>` not found | loadUser | **489** | **2** | ongoing |

- **New in a release** and **regressed** (it came back after being marked resolved) are the two most useful alerts. They point straight at the deploy that caused them.
- **Sort by users, not events.** The NotFoundError has the most events, but it is one crawler hitting dead links. It is not a bug: filter it or downgrade it to a warning.

### Capturing errors in Node

```ts
import * as Sentry from "@sentry/node";
Sentry.init({ dsn: process.env.SENTRY_DSN, release: process.env.GIT_SHA, environment: "production", tracesSampleRate: 0 });

app.use((err, req, res, next) => {                 // Express error handler, after all routes
  if (!(err instanceof NotFoundError)) Sentry.captureException(err, { user: { id: hash(req.user?.id) } });
  res.status(err.status ?? 500).json({ error: "internal" });
});

process.on("unhandledRejection", (err) => { Sentry.captureException(err); });
process.on("uncaughtException", async (err) => { Sentry.captureException(err); await Sentry.flush(2000); process.exit(1); });
```

Upload **source maps** in CI for each release. Scrub personal data before sending. Set rate limits so an error storm does not flood the tracker or the bill.

## CPU profiling

A **sampling profiler** looks at the call stack many times a second and counts where the code was:

- **Self time**: the function itself was running.
- **Total time**: self time plus everything it called.

From the script, a real V8 CPU profile (with `node:inspector`) of a slow report endpoint:

| Function | Share of the request |
|---|---|
| handleReport | 100% (total) |
| **dedupeSlow** | **about 80%**, almost all self time |
| renderRows | about 8% |
| parseFilters | about 6% |

The profile points at one function: a nested loop that removes duplicates in O(n²). Replacing it with a `Set` cut the request from about 25 ms to about 5 ms. Without a profile, people guess, and they usually guess the database or JSON.

A **flame graph** draws the same data: width is time, stacked by call. Look for wide plateaus at the top: that is self time.

How to profile Node:

| Tool | When |
|---|---|
| `node --cpu-prof app.js` | Writes a `.cpuprofile` on exit. Open it in Chrome DevTools |
| `node --inspect` + Chrome DevTools | Live profiling of a running process (never expose the port) |
| clinic.js (doctor, flame), 0x | Local load tests, with a diagnosis |
| **Continuous profiling**: Pyroscope, Parca, Datadog, Grafana | Always-on, low-overhead sampling in production, compared across releases |

## The event loop

Node runs your JavaScript on **one thread** (Module 07, Topic 02). While one handler runs synchronous code, nothing else runs: not other requests, not timers, not health checks.

From the script, a real HTTP server with one `/export` route that does 200 ms of synchronous work:

| | /health takes | Event loop |
|---|---|---|
| Alone | median about 4–9 ms | delay p99 about 20 ms |
| Arriving with one /export | **about 210 ms** | delay max about 205 ms, busy 100% |

One slow handler made every other request 200 ms slower. Enough of them and the liveness probe fails too (Module 11 Topic 05).

Measure it all the time:

```ts
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
const h = monitorEventLoopDelay({ resolution: 20 }); h.enable();
setInterval(() => {
  lagP99.set(h.percentile(99) / 1e6); h.reset();                      // milliseconds
  utilization.set(performance.eventLoopUtilization(last).utilization);
}, 10_000);
```

`prom-client`'s default metrics include `nodejs_eventloop_lag_seconds`. Usual causes and fixes:

| Cause | Fix |
|---|---|
| `JSON.parse` / `stringify` of big payloads | Smaller pages, streaming |
| Sync crypto: `pbkdf2Sync`, `bcrypt.hashSync` | The async versions (they use the thread pool) |
| CPU-heavy loops, image or PDF work | `worker_threads` (Module 07, Topic 03), or a job queue (Module 09) |
| Catastrophic regex backtracking | Safer patterns, input length limits |
| `fs.readFileSync` in a request | `fs.promises` |

## Memory leaks

A leak is memory that stays reachable when nothing needs it (Module 07, Topic 04). Heap after GC climbs with each request until the process hits its limit and is OOMKilled.

From the script, a response cache with a session ID in the key, so every request is a miss:

| Cache | Heap growth after 20,000 requests (after GC) |
|---|---|
| No limit | **+19.6 MB**, 20,000 entries, and still growing |
| Bounded to 1,000 entries | +0.8 MB |

The **heap sampling profiler** (`HeapProfiler.startSampling`) reports which function allocated the memory that is still alive: `cacheResponse` about 15 MB, then the cache keys (about 3 MB), then the Map's own table.

Usual leaks: caches with no limit, event listeners never removed, arrays used as queues that are never drained, closures holding large objects, timers never cleared. How to find them:

- **Graph heap used after GC** over hours. A sawtooth that keeps rising is a leak.
- **Heap snapshots**: take two (`v8.writeHeapSnapshot()` or DevTools), compare them, and follow the **retainers** of the growing objects.
- `node --heapsnapshot-near-heap-limit=1` writes a snapshot just before the crash.
- **Heap sampling** or continuous memory profiling in production: cheap enough to leave on.

## In production

- An error tracker with releases, source maps, hashed user IDs and alerts on **new** and **regressed** issues.
- Expected errors (404s, validation) are not exceptions to track: log them, count them.
- `uncaughtException`: report, flush, exit, and let the orchestrator restart the process. Do not continue in an unknown state.
- Event loop lag and utilization on every Node dashboard. Alert when lag stays high.
- Continuous profiling, so "why is 1.5.0 slower?" has an answer from production data.
- Memory limits set (Module 11 Topic 06), heap after GC graphed, snapshot on near-OOM.

## Common mistakes

- Grouping errors by message, or tracking every 404 as an exception.
- Sorting issues by event count, so one noisy client hides a bug that hits hundreds of users.
- No source maps: stack traces point at line 1 of a minified bundle.
- Guessing at performance problems instead of profiling.
- Sync CPU work in request handlers.
- Caches with no size limit or TTL.
- `--inspect` exposed on a public interface (it allows running any code).

## Advantages and disadvantages

**Advantages**

- From "errors went up" to "this bug, since 1.5.0, 59 users" in seconds.
- Profiles end the guessing about where time and memory go.
- Continuous profiling compares releases with real production load.

**Disadvantages**

- Another service and SDK, with cost per event and privacy concerns.
- Profilers add some overhead. Heap snapshots pause the process and can be huge.
- Good grouping and alert rules need tuning.

## When to use it, and when not

**Use it when**

- Any production service: error tracking from day one. Profiling whenever latency, CPU or memory surprise you.

**Avoid it when**

- Heap snapshots on a busy production instance: they pause the process for seconds. Take them on a drained instance, or use sampling.

## Interview questions

**How does an error tracker group errors, and why not by message?** It builds a fingerprint from the error type, the message with variable parts (IDs, numbers) removed, and the top in-app stack frames without line numbers. Raw messages create a new issue for every ID. Messages alone merge different bugs that happen to share a message, like two `Cannot read properties of undefined` errors in different functions.

**A Node service's latency jumps for all routes at once. What do you suspect?** The event loop is blocked by synchronous work in some handler: CPU-heavy code, sync crypto, a big JSON payload, a regex. Check event loop lag and utilization, then take a CPU profile to find the function. Fix with async APIs, worker threads or a queue.

## Exercises

1. An issue has 10,000 events from 3 users. Another has 200 events from 180 users. Which first?
2. The CPU profile shows `handleReport` total 100%, self 2%. Where is the time?

<details><summary>Answers</summary>

1. The second: it affects 60 times more people. The first is probably a retrying client or a bot. Check it, then filter or rate-limit it.
2. In the functions it calls. Look at its children and find the one with the largest total time and high self time.
</details>

## Summary

Error trackers turn many events into a few issues, using a fingerprint of type, normalized message and in-app frames. In the script that gave 4 issues for 4 bugs, against 564 by raw message and 3 by message alone. Alert on new and regressed issues per release, and sort by users affected. A CPU profile showed one O(n²) function using 80% of a request, and fixing it made the request about 5 times faster. One 200 ms synchronous handler made every health check take about 210 ms, because Node runs JavaScript on one thread. Watch event loop lag. An unbounded cache grew the heap by 19.6 MB in 20,000 requests, and the heap sampler named the function that allocated it.

## Quiz

1. What goes into an error fingerprint, and what is left out?
2. What is the difference between self time and total time?
3. Why does a slow synchronous handler slow down other routes?
4. Name two tools to measure event loop health in Node.
5. How do you find what is retaining leaked memory?

<details><summary>Quiz answers</summary>

1. In: error type, message with variable parts removed, top in-app function names. Out: line numbers, IDs, frames from node_modules and Node internals.
2. Self time is time running the function's own code. Total time also includes the functions it called.
3. JavaScript runs on one thread. While the handler runs, the event loop cannot handle any other callback.
4. `monitorEventLoopDelay` and `performance.eventLoopUtilization`, or prom-client's default event loop lag metric.
5. Compare two heap snapshots and follow the retainers of the objects that grew, or use heap sampling to see which function allocated the live memory.

</details>

## Runnable code

- [code/profiling.ts](code/profiling.ts): Real errors grouped by message and by fingerprint, issues marked new and regressed across releases, a real CPU profile that finds a slow function, an HTTP server blocked by one synchronous route, and a memory leak found with the heap sampling profiler

---

← [SLOs and Alerting](../09-slos-and-alerting/) · [Module index](../) →
