# Sagas — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/09-sagas/code/saga.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [saga.ts](saga.ts) | A stored orchestrator that goes forward, goes back, and survives a crash at every single point |
