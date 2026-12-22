# The Event Loop — Cheat Sheet

```bash
node --cpu-prof app.js                  # what is calculating?
node --trace-sync-io app.js             # warns of synchronous I/O after start-up
UV_THREADPOOL_SIZE=8 node app.js        # larger pool
npx clinic doctor -- node app.js        # diagnosis
```

```ts
// utilisation over the last interval
let last = performance.eventLoopUtilization();
setInterval(() => { const now = performance.eventLoopUtilization(); console.log(performance.eventLoopUtilization(now, last).utilization); last = now; }, 5000);
```

| Function | When does it run? |
|---|---|
| `process.nextTick` | Immediately after the current code |
| `queueMicrotask`, `.then` | After that, before the loop continues |
| `setImmediate` | In this round, after I/O |
| `setTimeout(f, 0)` | After at least 1 ms |
