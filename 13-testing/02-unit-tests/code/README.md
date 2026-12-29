# Unit Tests — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/02-unit-tests/code/unit.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [unit.ts](unit.ts) | A real node:test run of table-driven tests that catches a planted bug, boundary values against typical values, and a clock-dependent test run at every minute of the day with mock timers |
