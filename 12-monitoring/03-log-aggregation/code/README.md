# Log Aggregation — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/03-log-aggregation/code/log-pipeline.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [log-pipeline.ts](log-pipeline.ts) | Lines lost when the agent falls behind rotation, a stack trace torn into events, 100,000 lines indexed fully and stored as labelled compressed chunks (real gzip), and what a user ID label does to it |
