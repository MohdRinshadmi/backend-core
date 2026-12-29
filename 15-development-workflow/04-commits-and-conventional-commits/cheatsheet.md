# Commits and Conventional Commits — Cheat Sheet

```
feat(cart): add saved carts
fix(tax): use the shipping country for VAT        Fixes #418
perf(search): cache category counts
refactor(cart): extract pricing                   (no release)
feat(api)!: remove the v1 orders endpoint         BREAKING CHANGE: use /v2/orders
revert: feat(cart): add saved carts               This reverts commit 9f826dc.
```

| Type | Bump |
|---|---|
| fix, perf | patch |
| feat | minor |
| `!` / BREAKING CHANGE | major (minor before 1.0.0) |
| docs, test, ci, build, chore, style, refactor | none |

```bash
git add -p                                  # stage hunks
git commit --fixup <sha>                    # mark a fix for an earlier commit
git rebase -i --autosquash origin/main      # fold fixups in
git commit -v                               # see the diff while writing
git log --format='%h %s' v1.4.2..HEAD        # commits since the tag
```

```js
// commitlint.config.js
export default { extends: ["@commitlint/config-conventional"], rules: { "header-max-length": [2, "always", 72] } };
```

Release tools: release-please · semantic-release · changesets · git-cliff · conventional-changelog.

Message checklist: one change · imperative · ≤ 72 · why in the body · issue reference · no secrets.
