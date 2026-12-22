# Cache Invalidation — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 05-caching/04-invalidation/code/invalidation.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [invalidation.ts](invalidation.ts) | A forgotten copy, versioned keys, a delete before COMMIT, and invalidation driven by the database's own change log |
