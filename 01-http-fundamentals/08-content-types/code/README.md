# Content Types — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/08-content-types/code/body-parser.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [body-parser.ts](body-parser.ts) | Parses JSON, urlencoded and multipart by hand, with the correct 400, 413 and 415 answers |
