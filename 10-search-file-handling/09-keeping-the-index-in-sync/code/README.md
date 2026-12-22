# Keeping the Index in Sync — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 10-search-file-handling/09-keeping-the-index-in-sync/code/sync.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [sync.ts](sync.ts) | Lost writes, wrong order, 3,000 random changes with hundreds of crashes, a rebuild while writing goes on, and a comparison that repairs |
