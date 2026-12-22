# Direct and Resumable Uploads — Code

Needs Node 22.5+ and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 10-search-file-handling/03-direct-and-resumable-uploads/code/resumable.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [resumable.ts](resumable.ts) | An upload that continues after broken connections, what parts save with a bad line, and how a server checks files it has never seen |
