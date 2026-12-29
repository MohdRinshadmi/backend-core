# Dashboards — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/06-dashboards/code/dashboards.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [dashboards.ts](dashboards.ts) | RED per route against one total, a connection pool whose waits explode near full utilization, and a spike that vanishes when the graph step grows |
