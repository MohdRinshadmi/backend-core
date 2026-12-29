# Observability Basics — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/01-observability-basics/code/signals.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [signals.ts](signals.ts) | One incident seen through a metric, a trace and wide events that find the cause, and what each signal costs to store |
