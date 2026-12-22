# CSP and Security Headers — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/04-csp-and-security-headers/code/headers.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [headers.ts](headers.ts) | A server with a new nonce for each page, a small model of which scripts the browser then runs, four weak policies, and a check for the pipeline |
