# SLOs and Alerting — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/09-slos-and-alerting/code/slo.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [slo.ts](slo.ts) | 30 days of traffic minute by minute with an outage, a slow burn and harmless blips; the error budget and who spent it; burn rates; a weekly budget policy; and threshold alerts against multi-window burn-rate alerts |
