# Pull Requests and Code Review — Cheat Sheet

```markdown
<!-- .github/pull_request_template.md -->
## What and why

Fixes #

## How to test

## Notes for reviewers / risks
- [ ] Migration is backwards compatible
- [ ] Feature flag: none / name
```

```
# .github/CODEOWNERS: broad first, specific last (last match wins)
*                 @org/maintainers
/src/             @org/backend
*.sql             @org/dba
/db/migrations/   @org/dba
/src/payments/    @org/payments
/.github/         @org/platform
```

| Comment label | Meaning |
|---|---|
| `issue (blocking):` | must change before merge |
| `suggestion:` | consider it |
| `nit:` | minor, optional |
| `question:` | I want to understand |
| `praise:` | this is good |

```bash
gh pr create --fill --draft
gh pr view --web
gh pr checks
gh pr review --approve -b "LGTM, one nit"
git rebase --update-refs main      # keep a stack of branches in sync
```

Branch protection: required reviews (1–2) · code owner review · dismiss stale approvals · required checks · up to date / merge queue · conversation resolution.

Size labels: XS < 50 · S < 200 · M < 400 · L < 1000 · XL ≥ 1000 lines.
