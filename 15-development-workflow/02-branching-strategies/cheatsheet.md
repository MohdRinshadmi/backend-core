# Branching Strategies — Cheat Sheet

```bash
# trunk-based / GitHub flow
git switch -c feat/checkout-button main
# ... small change, commit ...
git fetch origin && git rebase origin/main      # stay close to main
git push -u origin feat/checkout-button         # open a PR, merge today

# release branch with fixes on main first
git switch -c release/2.4 v2.4.0
git switch main && git commit -m "fix: rounding in totals"
git switch release/2.4 && git cherry-pick -x <fix-sha>   # -x records the origin
```

| Strategy | Long-lived | Deploy from | Fits |
|---|---|---|---|
| Trunk-based | main | main | services, continuous delivery |
| GitHub flow | main | main | same, with PRs |
| Git flow | main, develop | release tags | scheduled versioned releases |
| Release branches | main + release/x.y | release/x.y | apps, libraries, several versions |

Branch protection on main: require PR · require review · require status checks · require up to date or merge queue · no force-push · no deletion.

Merge queues: GitHub merge queue · GitLab merge trains · Mergify · Bors · Aviator.

Branch naming: `feat/…`, `fix/…`, `chore/…`, or `<ticket>-short-name`. Delete after merge.
