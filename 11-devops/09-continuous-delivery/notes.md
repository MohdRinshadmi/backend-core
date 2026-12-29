# Continuous Delivery — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Small changes, one artifact, promoted unchanged, released gradually, reversible in a minute.

## Strategies
recreate · rolling · blue-green (instant switch back, double capacity) · canary (few users, automatic analysis) · feature flags (deploy ≠ release)

## Rollback rules
data stays compatible: expand → deploy → contract · migrations as a step before the deploy · config changes roll out too (hashed ConfigMap names)

## GitOps
git = desired state · agent pulls and reconciles · deploy = commit · rollback = revert · drift reverted

## What trips people up
- Rebuilding per environment ships untested bits.
- Canary analysis without a minimum sample rolls back good releases.
- Blue-green shares the database: destructive migrations break both colours.
- A ConfigMap change does not restart pods.
- `kubectl apply` from laptops next to GitOps.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
