# JSON Web Tokens — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/04-jwt/code/jwt.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [jwt.ts](jwt.ts) | ES256 signing and checking from scratch, key rotation, and five attacks that must fail |
