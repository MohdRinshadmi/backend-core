# Long Jobs — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 09-background-processing/05-long-jobs/code/newsletter.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [newsletter.ts](newsletter.ts) | A newsletter that dies at every possible point, OFFSET against keyset, progress, cancelling, and two workers on one job |
