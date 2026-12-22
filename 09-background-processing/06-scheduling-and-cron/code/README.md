# Scheduling and Cron — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 09-background-processing/06-scheduling-and-cron/code/cron.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [cron.ts](cron.ts) | A cron parser with time zones, both clock changes, two schedulers at once, missed runs, and runs that overlap |
