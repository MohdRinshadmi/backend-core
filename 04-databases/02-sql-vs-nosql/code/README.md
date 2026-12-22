# SQL vs NoSQL — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/02-sql-vs-nosql/code/single-table.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [single-table.ts](single-table.ts) | The same shop in a DynamoDB-like table and in SQL: how many items each question has to read |
