# REST — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/01-rest/code/orders-api.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [orders-api.ts](orders-api.ts) | A small REST API: creation, explicit response shape, state conflicts, an action, and a long-running job |
