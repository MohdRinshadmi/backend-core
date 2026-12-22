# CAP and Consistency Models — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/07-cap-and-consistency/code/quorum.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [quorum.ts](quorum.ts) | Stale reads for different R and W, a partition handled by CP and AP stores, and three ways of merging |
