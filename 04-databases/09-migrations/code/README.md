# Schema Migrations — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/09-migrations/code/migrate.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [migrate.ts](migrate.ts) | A migration runner, and a column rename in which old and new versions work side by side at every step |
