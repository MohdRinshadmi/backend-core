# Git Hooks and Automation — Code

Needs Node 22+, git and node on the PATH, and one `npm install` at the repo root. Run from the repo root:

```bash
npx tsx 15-development-workflow/07-git-hooks-and-automation/code/hooks.ts
```

Each script checks its own results and exits. If you change a rule and break it, an assertion fails. It creates real repositories with real hooks in a temporary directory and deletes them at the end. The "secret" is a fake AWS-style key built at runtime.

| File | What it shows |
|------|---------------|
| [hooks.ts](hooks.ts) | A pre-commit hook reading the working tree against the staged blob, a commit-msg hook, hooks missing in a fresh clone until `core.hooksPath` is set, and `--no-verify` caught by a CI scan |
