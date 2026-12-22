# Safe Methods — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/17-safe-methods/code/crawler.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [crawler.ts](crawler.ts) | A harmless crawler visits two versions of the same blog and deletes every post in the one with unsafe GETs |
