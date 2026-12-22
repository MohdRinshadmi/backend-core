# Query Plans and Optimization — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/04-query-plans/code/rewrites.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [rewrites.ts](rewrites.ts) | Four slow or wrong queries, their plans, and the rewritten versions measured on 200,000 rows |
