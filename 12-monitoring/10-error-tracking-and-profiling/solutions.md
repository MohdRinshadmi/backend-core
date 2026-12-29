# Error Tracking and Profiling — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** `priceCart` and `applyCoupon` both throw `TypeError: Cannot read properties of undefined (reading 'price')`. Only the stack frames tell them apart.

**2.** All 489 events come from 2 users: a crawler on dead links. It is expected behavior, not a bug. The payments timeout hits 170 users and the TypeErrors about 60 each.

**3.** Node runs JavaScript on one thread. The health request is read only after the 200 ms loop in `/export` finishes, so it waits in line.

## B. Build

**4.** Every issue splits: the old ones stop and "new" issues appear for the same bugs. Release alerts fire for nothing, and the resolved and regressed history is lost. That is why fingerprints use function names, not lines.

**5.** Keep per-issue counts per hour. Fire when the last hour is above 10 times the median of the previous 24 hours, with a minimum count to avoid noise on rare issues.

**6.** `new Worker(new URL("./export-worker.ts", import.meta.url))` with the loop inside. The handler awaits a message from the worker. The event loop stays free, and `/health` stays at a few milliseconds.

**7.** `emitter.on("tick", () => use(bigObject))` inside the handler. Heap sampling shows the closures and objects allocated in the handler. `emitter.listenerCount("tick")` grows with requests, and Node prints a MaxListenersExceededWarning after 10.

## C. Reason

**8.** A ticket, prioritized for the release owner: it is new in this release, so it is likely a real regression, and it is cheap to fix now. It does not page, because the SLO is not at risk.

**9.** Compare the two releases' flame graphs (a diff view): find the functions whose self time grew. Then check the changes in those code paths between the releases.

**10.** Probably not: caches warming up, the JIT, and heap sizing settle after a while. A leak keeps growing. Check heap after GC over a longer period, and that caches have limits.
