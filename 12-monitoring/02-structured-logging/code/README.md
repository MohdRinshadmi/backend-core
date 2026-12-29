# Structured Logging — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 12-monitoring/02-structured-logging/code/logger.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [logger.ts](logger.ts) | A regex over text logs against a query over JSON, interleaved requests told apart by AsyncLocalStorage, a request object logged with and without redaction, and log volume with debug lines kept only for failures |
