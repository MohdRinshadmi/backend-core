# Continuous Integration — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Small changes, merged often, each built and tested automatically. `main` is always green.

## Speed
graph, not a line → shorten the critical path · cache by content hash · shard by duration · test only what is affected · target < 10 min

## Trust
flaky = fails without a bug · 1 − (1 − p)ⁿ adds up fast · count retries · quarantine with an owner · fix causes

## Security
pin actions by SHA · `permissions:` read-only by default · no secrets for forks · OIDC instead of stored keys

## What trips people up
- Speeding up jobs off the critical path saves nothing.
- A cache key with the commit SHA never hits. One without the lock hash restores wrong packages.
- Blanket retries turn red to green and hide the rot.
- Two green pull requests can make a red `main` without a merge queue.
- CI scripts that differ from local scripts.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
