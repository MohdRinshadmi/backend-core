# How Search Works — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 10-search-file-handling/06-how-search-works/code/inverted-index.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [inverted-index.ts](inverted-index.ts) | A small search engine: from text to words, an inverted index, phrases, prefixes and BM25, compared with looking through everything |
