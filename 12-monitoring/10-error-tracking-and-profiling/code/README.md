# Error Tracking and Profiling — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/10-error-tracking-and-profiling/code/profiling.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [profiling.ts](profiling.ts) | Real errors grouped by message and by fingerprint, issues marked new and regressed across releases, a real CPU profile that finds a slow function, an HTTP server blocked by one synchronous route, and a memory leak found with the heap sampling profiler |
