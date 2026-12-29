# Test Data and Isolation — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/08-test-data-and-isolation/code/test-data.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [test-data.ts](test-data.ts) | A shared fixture against a factory over 200 random orders, a new required field with literals against a factory, four real worker threads inserting into one SQLite file with four email schemes, and a test that depends on a random age |
