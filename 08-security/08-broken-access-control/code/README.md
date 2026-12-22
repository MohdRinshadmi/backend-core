# Broken Access Control — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/08-broken-access-control/code/access.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [access.ts](access.ts) | The same API without and with access checks, and one table of expectations that tests every route as every user |
