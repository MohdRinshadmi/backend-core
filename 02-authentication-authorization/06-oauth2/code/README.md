# OAuth 2 — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 02-authentication-authorization/06-oauth2/code/pkce-flow.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [pkce-flow.ts](pkce-flow.ts) | The complete code flow with PKCE, both sides in one file, and four attacks that fail |
