# Same-Origin Policy and CORS — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/05-cors/code/cors.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [cors.ts](cors.ts) | A real API and a client with the browser's rules: reading, writing, preflight, cookies, and four wrong ways to check the origin |
