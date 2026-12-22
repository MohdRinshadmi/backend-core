# Versioning and Evolution — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 03-api-development/04-versioning-and-evolution/code/versions.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [versions.ts](versions.ts) | One core that always uses the latest format, with a chain of small transformers serving older clients |
