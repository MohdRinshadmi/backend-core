# Git Internals — Code

Needs Node 22+, git on the PATH, and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 15-development-workflow/01-git-internals/code/objects.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails. It works in a temporary directory and deletes it at the end.

| File | What it shows |
|------|---------------|
| [objects.ts](objects.ts) | Blobs, trees and commits written by hand and verified by the real Git, deduplicated snapshots, branches as 41-byte files, and a rewritten commit changing every later ID |
