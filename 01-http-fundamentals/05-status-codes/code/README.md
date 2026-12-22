# HTTP Status Codes — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/05-status-codes/code/retry.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [retry.ts](retry.ts) | Maps errors to status codes in one place, and a client that retries only the codes worth retrying |
