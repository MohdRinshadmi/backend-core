# Isolation Levels and Locking — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/06-isolation-and-locking/code/concurrency.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [concurrency.ts](concurrency.ts) | Lost update and write skew reproduced with two connections, then fixed in three ways |
