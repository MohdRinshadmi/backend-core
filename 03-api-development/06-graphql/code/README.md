# GraphQL — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/06-graphql/code/dataloader.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [dataloader.ts](dataloader.ts) | The N+1 problem and a DataLoader written from scratch: 51 queries become 2 |
