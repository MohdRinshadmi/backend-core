# Worker Threads and Cluster — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/03-workers-and-cluster/code/workers.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [workers.ts](workers.ts) | A worker pool with time limits and replacement of dead workers, transfer against copying, and shared memory with Atomics |
