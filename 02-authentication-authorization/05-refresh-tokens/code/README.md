# Refresh Tokens — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/05-refresh-tokens/code/rotation.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [rotation.ts](rotation.ts) | Rotation, theft detection by family, isolation between devices, and a client that refreshes once for many callers |
