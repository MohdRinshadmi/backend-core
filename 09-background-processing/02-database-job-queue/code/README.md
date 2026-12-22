# A Job Queue in Your Database — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 09-background-processing/02-database-job-queue/code/db-queue.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [db-queue.ts](db-queue.ts) | A jobs table with atomic claims, unique jobs, leases with heartbeat and fencing, worked off by four real threads |
