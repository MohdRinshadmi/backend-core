# API Keys and Service Authentication — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/10-service-authentication/code/api-keys.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [api-keys.ts](api-keys.ts) | API keys that are hashed, scoped and rotated, and signed requests that resist tampering and replay |
