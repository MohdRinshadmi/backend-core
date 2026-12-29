# Startup and Warm-up — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 14-production-engineering/03-startup-and-warm-up/code/startup.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails. Part 2 and 3 use real HTTP servers, so their timings vary a little from run to run.

| File | What it shows |
|------|---------------|
| [startup.ts](startup.ts) | Connection pools during steady state, rollouts and autoscaling, real HTTP servers taking traffic before and after initialisation, a cold and a warmed cache, and 50 pods reconnecting with and without jitter |
