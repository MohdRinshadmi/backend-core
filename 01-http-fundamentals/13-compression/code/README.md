# Compression — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 01-http-fundamentals/13-compression/code/compression.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [compression.ts](compression.ts) | Compares gzip and Brotli on JSON and random data, serves negotiated responses, and stops a decompression bomb |
