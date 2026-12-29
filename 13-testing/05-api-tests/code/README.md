# API Tests — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 13-testing/05-api-tests/code/api.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [api.ts](api.ts) | Nine API tests over real HTTP against a first and a fixed version of an order API (malformed JSON, Location header, access control, leaked fields, leaked internals, idempotency race), and the time per request |
