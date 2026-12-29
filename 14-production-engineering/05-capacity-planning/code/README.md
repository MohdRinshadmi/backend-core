# Capacity Planning — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 14-production-engineering/05-capacity-planning/code/capacity.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails. Part 1 is a real load test, so its numbers depend on your machine. It takes about 15 seconds.

| File | What it shows |
|------|---------------|
| [capacity.ts](capacity.ts) | A load test of a real server with rising concurrency, a simulated queue at five utilisations, headroom for losing a zone, and an exponential against a linear forecast |
