# Metrics and Prometheus — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/04-metrics-and-prometheus/code/prometheus.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [prometheus.ts](prometheus.ts) | Counters, gauges and histograms in the text format scraped over real HTTP, rate() across a restart, a reset-on-read gauge against a counter with two scrapers, and series counts for three label choices |
