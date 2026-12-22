# OpenID Connect — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/07-openid-connect/code/id-token.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [id-token.ts](id-token.ts) | Full ID token validation, five bad tokens refused, and account matching that resists email takeover |
