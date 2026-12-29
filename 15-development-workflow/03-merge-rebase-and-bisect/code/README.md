# Merge, Rebase and Bisect — Code

Needs Node 22+, git on the PATH, and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 15-development-workflow/03-merge-rebase-and-bisect/code/history.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails. It works on real repositories in a temporary directory, builds long histories with `git fast-import`, and deletes everything at the end.

| File | What it shows |
|------|---------------|
| [history.ts](history.ts) | One branch integrated by merge, rebase and squash on real repositories, `git bisect run` on clean, squashed and messy histories, and a force-push to a shared branch with and without `--force-with-lease` |
