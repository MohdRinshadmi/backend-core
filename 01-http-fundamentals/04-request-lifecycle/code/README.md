# HTTP Request Lifecycle — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/04-request-lifecycle/code/lifecycle.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [lifecycle.ts](lifecycle.ts) | Middleware run as an onion with early exit and error handling, then the timing of a new connection compared with a reused one |
