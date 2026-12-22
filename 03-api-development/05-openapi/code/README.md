# OpenAPI — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/05-openapi/code/contract.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [contract.ts](contract.ts) | One route table that generates the OpenAPI document and checks live responses against it, catching a drifting handler |
