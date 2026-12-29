# Histograms and Percentiles — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/05-histograms-and-percentiles/code/percentiles.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [percentiles.ts](percentiles.ts) | An average that hides the tail, four pods whose p99s cannot be averaged but whose histograms can be merged, coarse and fitting buckets, fan-out to 20 backends, and a load test that misses a 2-second freeze |
