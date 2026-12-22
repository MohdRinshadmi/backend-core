# Background Jobs — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 09-background-processing/01-background-jobs/code/jobs.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [jobs.ts](jobs.ts) | Mail in the request, "fire and forget" and a stored job compared, with a real process that is killed in between |
