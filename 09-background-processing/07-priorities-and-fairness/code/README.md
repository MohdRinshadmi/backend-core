# Priorities and Fairness — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 09-background-processing/07-priorities-and-fairness/code/fairness.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [fairness.ts](fairness.ts) | First come first served, customers in turn, limits per customer, priorities with ageing, and separate pools, all compared in a simulation |
