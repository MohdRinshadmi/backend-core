# Single Sign-On — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/09-single-sign-on/code/sso.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [sso.ts](sso.ts) | One identity provider and two applications: silent second login, audience checks, tenant isolation, and what logout does not do |
