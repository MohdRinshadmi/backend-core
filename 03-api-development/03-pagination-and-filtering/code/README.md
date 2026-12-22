# Pagination, Filtering and Sorting — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/03-pagination-and-filtering/code/keyset.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [keyset.ts](keyset.ts) | Offset and keyset pagination on 300,000 rows: equal results, very different speed, and correct handling of ties |
