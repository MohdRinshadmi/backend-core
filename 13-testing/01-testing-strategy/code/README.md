# Testing Strategy — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/01-testing-strategy/code/strategy.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [strategy.ts](strategy.ts) | Three suite shapes against the same 400 bugs (bugs caught, run time, false reds, files to check), and a behavior test against an implementation test across a refactor and a real bug |
