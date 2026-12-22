# Uploads — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 10-search-file-handling/01-uploads/code/uploads.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [uploads.ts](uploads.ts) | A streaming multipart parser tested with every possible portion size, memory with and without streaming, limits, and lost connections |
