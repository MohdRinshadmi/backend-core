# Retries and Dead Letters — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 09-background-processing/04-retries-and-dead-letters/code/retries.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [retries.ts](retries.ts) | A one-hour outage survived (or not) by four retry policies, a decision by kind of error, and repairing a dead-letter queue |
