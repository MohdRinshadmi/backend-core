# Image Processing — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 10-search-file-handling/05-image-processing/code/images.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [images.ts](images.ts) | PNG read and written without a library: size from the header, decompression bombs, hidden metadata, clean scaling and variants with stable names |
