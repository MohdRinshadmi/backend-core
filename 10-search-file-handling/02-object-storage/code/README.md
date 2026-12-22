# Object Storage — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 10-search-file-handling/02-object-storage/code/object-store.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [object-store.ts](object-store.ts) | A small S3 with prefixes, conditional writes and presigned URLs whose signature matches the example in the AWS documentation |
