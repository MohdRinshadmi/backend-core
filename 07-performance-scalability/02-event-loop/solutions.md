# The Event Loop — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** As long as the calculation. The timer is due, but its callback cannot run until the thread is free.

**2.** Four run in parallel in the pool, if there are enough cores. The others wait for a free thread.

**3.** No. The microtasks are completed before anyone else gets a turn.

## B. Build

**4.**

```ts
async function chunked<T>(items: T[], fn: (t: T) => void, ms = 10) {
  let start = performance.now();
  for (const it of items) {
    fn(it);
    if (performance.now() - start > ms) { await setImmediate(); start = performance.now(); }
  }
}
```

**5.** Start `n` runners that each take the next index until none are left, and wait for all with `Promise.all`.

**6.** `monitorEventLoopDelay` and `eventLoopUtilization`, read every 5 seconds and served as JSON or as Prometheus metrics.

**7.** Read the p99 of the delay each second into a variable, and check it in the first middleware. This is simple load shedding (Topic 11).

## C. Reason

**8.** Another request is blocking the loop. Profile, and look for what calculates for that long.

**9.** Aggregate in SQL, or do it as a background job in another process, and stream the result.

**10.** It only helps if many file, zlib or crypto tasks wait, and crypto is limited by the number of cores. JavaScript does not become faster by it.
