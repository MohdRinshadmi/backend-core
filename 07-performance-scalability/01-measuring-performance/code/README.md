# Measuring Performance — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/01-measuring-performance/code/latency.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [latency.ts](latency.ts) | Percentiles against the mean, waiting under load, Little's Law, and why many load tests report numbers that are too good |
