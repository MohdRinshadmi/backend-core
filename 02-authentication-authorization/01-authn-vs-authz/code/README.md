# Authentication vs Authorization — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/01-authn-vs-authz/code/idor.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [idor.ts](idor.ts) | The most common API bug exploited and fixed, plus a server that refuses to start with an unprotected route |
