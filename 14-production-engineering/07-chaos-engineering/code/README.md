# Chaos Engineering — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 14-production-engineering/07-chaos-engineering/code/chaos.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails. It uses real HTTP servers, so latencies vary a little from run to run.

| File | What it shows |
|------|---------------|
| [chaos.ts](chaos.ts) | A checkout service and a recommendations service, a fault injector, a hypothesis with an abort condition, and the experiment run against a naive and a resilient checkout |
