# Stampedes, Hot Keys and Other Failures — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 05-caching/05-stampedes-and-hot-keys/code/stampede.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [stampede.ts](stampede.ts) | A stampede of 100 callers, then single flight, then stale-while-revalidate, plus a Bloom filter |
