# Elasticsearch — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 10-search-file-handling/08-elasticsearch/code/mini-es.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [mini-es.ts](mini-es.ts) | A small Elasticsearch with text and keyword fields, bool queries, facets, refresh, several shards, and the price of deep pages |
