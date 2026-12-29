# Blast Radius — Code

Needs Node 22+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 14-production-engineering/04-blast-radius/code/blast-radius.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [blast-radius.ts](blast-radius.ts) | Deploy waves and bake time against a slow memory leak, and a poison tenant on a shared fleet, in cells, and with shuffle sharding |
