# Git Hooks and Automation — Cheat Sheet

```bash
npm i -D husky lint-staged @commitlint/cli @commitlint/config-conventional
npx husky init                                  # creates .husky/ and the prepare script
echo "npx lint-staged" > .husky/pre-commit
echo 'npx --no -- commitlint --edit "$1"' > .husky/commit-msg

git config core.hooksPath .githooks             # without husky
git diff --cached --name-only --diff-filter=ACM # staged files
git show :path/to/file                          # staged content
git commit --no-verify                          # skip pre-commit and commit-msg
```

```yaml
# lefthook.yml
pre-commit:
  parallel: true
  commands:
    lint:   { glob: "*.{ts,js}", run: "npx eslint --fix {staged_files}", stage_fixed: true }
    format: { glob: "*.{ts,js,json,md}", run: "npx prettier --write {staged_files}", stage_fixed: true }
    secrets: { run: "gitleaks protect --staged" }
commit-msg:
  commands:
    lint: { run: "npx commitlint --edit {1}" }
```

| Hook | Budget | CI equivalent |
|---|---|---|
| pre-commit | < 5 s | lint, format check, secret scan |
| commit-msg | < 1 s | commitlint on PR title |
| pre-push | < 30 s or none | full test suite |

Server side: branch protection · required checks · push protection (secret scanning) · pre-receive hooks (self-hosted).
