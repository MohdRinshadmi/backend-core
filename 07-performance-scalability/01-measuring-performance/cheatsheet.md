# Measuring Performance — Cheat Sheet

```bash
npx autocannon -c 50 -d 30 http://localhost:3000/orders          # closed model: 50 connections, each waits
npx autocannon -c 50 -d 30 -R 500 http://localhost:3000/orders   # aims at 500 requests/s
node --cpu-prof --cpu-prof-dir=prof server.js                     # CPU profile
node --inspect server.js                                          # then chrome://inspect
```

```js
// k6: fixed arrival rate, with a goal that can fail the build
export const options = {
  scenarios: { s: { executor: "constant-arrival-rate", rate: 200, timeUnit: "1s", duration: "5m", preAllocatedVUs: 100 } },
  thresholds: { http_req_duration: ["p(95)<300"], http_req_failed: ["rate<0.01"] },
};
```

```ts
import { performance, createHistogram } from "node:perf_hooks";
const h = createHistogram();
const t = performance.now(); await work(); h.record(Math.max(1, Math.round((performance.now() - t) * 1000))); // µs
h.percentile(99);
```

| Symptom | Look at |
|---|---|
| CPU 100% | CPU profile |
| CPU low, yet slow | Waiting: queries, pool, other services |
| Slow only under load | Queues: pool, locks, event loop |
| Slower every hour | Memory, growing tables |
