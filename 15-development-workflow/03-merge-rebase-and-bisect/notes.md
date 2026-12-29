# Merge, Rebase and Bisect — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Same code, different history. Keep history useful: small commits that build, one method for main, no rewriting of shared work.

## Rules
squash or rebase small PRs onto main · merge commits for shared or long-lived branches · rebase only your own unshared branch · `--force-with-lease`, never `--force` · revert on shared branches · every commit on main builds · bisect instead of guessing

## Numbers from the script
- Merge 7 commits (IDs kept), rebase 6 (new IDs), squash 4.
- Bisect over 128: 7 runs to the exact commit; 3 runs to a 16-change sprint commit; 11 runs and 5 candidates with 40% broken commits.
- Force-push: Bob got Alice's work twice; lease refused the second rewrite.

## What trips people up
- Rebasing pulled branches.
- WIP commits on main.
- Conflicts resolved without tests.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
