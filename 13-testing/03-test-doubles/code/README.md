# Test Doubles — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/03-test-doubles/code/doubles.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [doubles.ts](doubles.ts) | Five kinds of double for a signup service, one shared suite run against a mock, a fake and real SQLite (which finds a case-sensitivity bug), and a retry with backoff tested with fake timers and real timers |
