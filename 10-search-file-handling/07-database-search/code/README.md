# Search in Your Database — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 10-search-file-handling/07-database-search/code/db-search.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [db-search.ts](db-search.ts) | LIKE against full text, weights, an index in the same transaction, input from users, typing errors and excerpts with highlighting |
