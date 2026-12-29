# Branching Strategies — Code

Needs Node 22+, git on the PATH, and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 15-development-workflow/02-branching-strategies/code/branching.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails. Part 1 uses a real Git repository in a temporary directory; parts 2 and 3 are models.

| File | What it shows |
|------|---------------|
| [branching.ts](branching.ts) | Real Git merges showing when lines conflict, a team model with branches living 1 to 14 days, and pull requests merged with and without a merge queue |
