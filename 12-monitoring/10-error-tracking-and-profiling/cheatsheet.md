# Error Tracking and Profiling — Cheat Sheet

```bash
node --cpu-prof --cpu-prof-dir=./profiles dist/server.js      # .cpuprofile on exit → Chrome DevTools
node --heap-prof dist/server.js                               # heap sampling profile on exit
node --heapsnapshot-near-heap-limit=1 dist/server.js          # snapshot before an OOM crash
node --inspect=127.0.0.1:9229 dist/server.js                  # DevTools; localhost only
kill -USR2 <pid>  # with --heapsnapshot-signal=SIGUSR2: snapshot on demand
npx clinic doctor -- node dist/server.js
```

```ts
import { Session } from "node:inspector/promises";
const s = new Session(); s.connect();
await s.post("Profiler.enable"); await s.post("Profiler.start");
/* work */ const { profile } = await s.post("Profiler.stop");     // save as .cpuprofile

import v8 from "node:v8";
v8.writeHeapSnapshot();                                           // .heapsnapshot, pauses the process

import { monitorEventLoopDelay, performance } from "node:perf_hooks";
const h = monitorEventLoopDelay({ resolution: 20 }); h.enable();
h.percentile(99) / 1e6;                                           // ms
performance.eventLoopUtilization();                               // { utilization }
```

| Symptom | First look |
|---|---|
| All routes slow at once | Event loop lag, CPU profile |
| CPU high, throughput flat | CPU profile, flame graph |
| Memory climbs, OOMKilled | Heap after GC, two snapshots |
| Errors up after deploy | Error tracker: new and regressed in that release |

| Fingerprint | |
|---|---|
| In | error type, normalized message, top in-app function names |
| Out | line numbers, IDs, numbers, node_modules and node: frames |
