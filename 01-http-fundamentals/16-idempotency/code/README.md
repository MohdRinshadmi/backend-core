# Idempotency — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/16-idempotency/code/idempotency.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [idempotency.ts](idempotency.ts) | Idempotency keys in a real SQL database: simultaneous sends, replay, reused keys and user scope |
