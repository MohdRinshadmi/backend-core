# Transactions and ACID — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 04-databases/05-transactions-and-acid/code/transfer.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [transfer.ts](transfer.ts) | A money transfer that survives a killed process, refuses an overdraft and can be retried safely |
