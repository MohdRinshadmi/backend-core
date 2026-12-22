# Caching Headers — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/14-caching-headers/code/browser-cache.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [browser-cache.ts](browser-cache.ts) | A toy browser cache and shared cache that obey Cache-Control, including the leak caused by a missing private |
