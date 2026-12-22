# ORMs, N+1 and Connection Pools — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/08-orms-and-connection-pools/code/pool.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [pool.ts](pool.ts) | A connection pool with a queue and timeouts, plus the self-deadlock that empties it |
