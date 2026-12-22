# MIME Types — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/09-mime-types/code/detect-type.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [detect-type.ts](detect-type.ts) | Finds a file's real type from its first bytes and applies an upload policy that catches lies |
