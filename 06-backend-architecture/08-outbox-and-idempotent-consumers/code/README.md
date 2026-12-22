# Outbox and Idempotent Consumers — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 06-backend-architecture/08-outbox-and-idempotent-consumers/code/outbox.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [outbox.ts](outbox.ts) | Dual writes that lose and invent events, then outbox and inbox that survive a crash at every point |
