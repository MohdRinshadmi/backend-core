# Caching Fundamentals — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 05-caching/01-caching-fundamentals/code/hit-rate.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [hit-rate.ts](hit-rate.ts) | Hit rate against cache size on realistic traffic, and two classic bugs: an incomplete key and a changed object |
