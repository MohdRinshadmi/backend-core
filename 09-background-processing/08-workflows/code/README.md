# Workflows — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 09-background-processing/08-workflows/code/durable.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [durable.ts](durable.ts) | A small engine for durable execution, killed at every possible point, then changed code, and fan-in with and without double counting |
