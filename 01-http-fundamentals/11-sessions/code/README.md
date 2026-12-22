# Sessions — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/11-sessions/code/session-server.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [session-server.ts](session-server.ts) | Sessions with fixation defence, hashed IDs, idle and absolute expiry, and real logout |
