# Property-Based Testing — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/09-property-based-testing/code/property.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [property.ts](property.ts) | A small property-testing library (generators, seeded runner, shrinker) that finds bugs in a CSV encoder, an interval merger and a binary search, all of which pass their example tests |
