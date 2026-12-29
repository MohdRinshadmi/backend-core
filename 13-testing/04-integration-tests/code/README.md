# Integration Tests — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/04-integration-tests/code/integration.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [integration.ts](integration.ts) | Four tests against real SQLite that find LIKE wildcard, foreign key and transaction bugs, and 200 tests run in random order with five isolation strategies, timed |
