# Caching Strategies — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 05-caching/02-caching-strategies/code/strategies.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [strategies.ts](strategies.ts) | Cache-aside with cached "not found" answers, and the two write orders under an unlucky interleaving |
