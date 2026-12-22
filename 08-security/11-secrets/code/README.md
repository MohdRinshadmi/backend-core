# Secrets Management — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 08-security/11-secrets/code/secrets.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [secrets.ts](secrets.ts) | A type that hides its value, a check at the start, redacted logs, a scanner for files, a change of key without an outage, and temporary access |
