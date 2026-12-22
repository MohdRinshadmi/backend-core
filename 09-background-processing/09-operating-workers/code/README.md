# Operating Workers — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 09-background-processing/09-operating-workers/code/worker.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [worker.ts](worker.ts) | A real worker process stopped in three ways, old and new payloads during a deploy, and how many workers you need |
