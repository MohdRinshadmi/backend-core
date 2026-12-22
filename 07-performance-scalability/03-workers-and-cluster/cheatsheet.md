# Worker Threads and Cluster — Cheat Sheet

```ts
// piscina
import Piscina from "piscina";
const pool = new Piscina({ filename: new URL("./work.js", import.meta.url).href, maxThreads: 7, maxQueue: 100 });
const result = await pool.run({ n: 42 }, { signal: AbortSignal.timeout(2000) });
```

```ts
// work.js
export default ({ n }) => heavy(n);
```

```bash
pm2 start app.js -i max          # one process per core without your own code
```

```ts
const shared = new Int32Array(new SharedArrayBuffer(4));
Atomics.add(shared, 0, 1);       // safe. shared[0]++ is not
```
