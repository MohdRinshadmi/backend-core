# Request Headers — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/06-request-headers/code/headers.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [headers.ts](headers.ts) | Content negotiation with quality values, and finding the real client IP when an attacker forges X-Forwarded-For |
