# Server-Side Request Forgery (SSRF) — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/07-ssrf/code/ssrf.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [ssrf.ts](ssrf.ts) | Six ways to an internal address against three versions of the same function, and a guarded lookup with real sockets |
