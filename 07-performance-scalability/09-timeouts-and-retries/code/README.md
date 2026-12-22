# Timeouts and Retries — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 07-performance-scalability/09-timeouts-and-retries/code/retries.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [retries.ts](retries.ts) | Deadlines that really abort, backoff with jitter, 27 requests from one, and a budget that stops a storm |
