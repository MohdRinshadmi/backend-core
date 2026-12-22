# Errors and Validation — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/02-errors-and-validation/code/schema.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [schema.ts](schema.ts) | A small Zod-like validator with inferred types, limits, unknown-field checks and problem+json output |
