# Cross-Site Request Forgery (CSRF) — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/06-csrf/code/csrf.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [csrf.ts](csrf.ts) | Four attacks against six configurations: SameSite, Sec-Fetch-Site and a token tied to the session, with a browser that decides about the cookie |
