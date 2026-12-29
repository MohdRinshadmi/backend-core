# End-to-End Tests — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/07-end-to-end-tests/code/e2e.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [e2e.ts](e2e.ts) | A real API with an asynchronous worker: fixed sleeps against polling, a shared test account against unique data, and automatic retries hiding a 3% duplicate-email bug |
