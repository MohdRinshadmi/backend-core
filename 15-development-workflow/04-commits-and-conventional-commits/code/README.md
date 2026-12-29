# Commits and Conventional Commits — Code

Needs Node 22+, git on the PATH, and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 15-development-workflow/04-commits-and-conventional-commits/code/commits.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails.

| File | What it shows |
|------|---------------|
| [commits.ts](commits.ts) | A Conventional Commits parser and linter, the next version from commit types, and a changelog generated from a real Git history |
