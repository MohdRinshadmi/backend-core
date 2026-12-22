# CDNs — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 05-caching/07-cdn/code/edge.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [edge.ts](edge.ts) | Edges and a shield in front of an origin: clean keys, collapsed misses, private responses, stale-while-revalidate and purge by tag |
