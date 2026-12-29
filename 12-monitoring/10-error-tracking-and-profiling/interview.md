# Error Tracking and Profiling — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why use an error tracker when you already have logs?
2. What is a source map, and why upload it?
3. What is the event loop, and what blocks it?

## Intermediate

4. How do error trackers group events into issues?
5. What is the difference between self time and total time in a profile?
6. How do you handle `uncaughtException` and `unhandledRejection`?

## Advanced

7. Latency rises on every route at once. How do you investigate?
8. How do you find a memory leak in a Node service in production?
9. What is continuous profiling, and why use it?

---

## Answer sketches

<details><summary>Show</summary>

**1.** It groups events into issues, links them to releases, counts users, alerts on new and regressed bugs, and shows stack traces with context. Logs give raw lines.

**2.** A file that maps compiled or minified code back to the original source. Without it, stack traces point at the wrong file and line.

**3.** The single thread that runs JavaScript callbacks one at a time. Synchronous CPU work, sync I/O, sync crypto, big JSON and bad regexes block it.

**4.** By a fingerprint: error type, normalized message, top in-app frames, without line numbers or IDs. Custom fingerprints when needed.

**5.** Self time is the function's own code. Total time includes everything it calls. High self time marks the code to fix.

**6.** Report the error and flush. For `uncaughtException`, exit and let the orchestrator restart the process, since its state is unknown. Treat unhandled rejections as bugs to fix (Node exits on them by default).

**7.** Check event loop lag and utilization, CPU and GC. Take a CPU profile under load, look for wide self time, check recent deploys, and move blocking work to async APIs, workers or a queue.

**8.** Graph heap after GC to confirm. Use heap sampling or continuous memory profiling. Take two snapshots on a drained instance, compare them, follow retainers. Look for unbounded caches, listeners and timers.

**9.** Always-on sampling profiles from production, stored over time, low overhead. You can compare releases and look back at incidents without reproducing them.

</details>
