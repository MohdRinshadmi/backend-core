# Eviction Policies — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 05-caching/06-eviction-policies/code/lru.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [lru.ts](lru.ts) | LRU against LFU on uneven traffic, before and after a scan |
