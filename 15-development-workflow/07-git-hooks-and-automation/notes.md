# Git Hooks and Automation — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Hooks for fast feedback on your machine; CI and the server for enforcement.

## Rules
check the index (`git show :file`), not the disk · lint-staged for staged files · hooks in the repo + core.hooksPath (husky, lefthook) · pre-commit in seconds · everything a hook checks is also checked in CI · push protection and branch protection on the server · rotate leaked secrets

## Numbers from the script
- Working-tree hook: key committed. Staged-blob hook: rejected.
- "fixed stuff" rejected by commit-msg.
- Fresh clone: key accepted until core.hooksPath set.
- --no-verify: accepted locally, found by the CI scan.

## What trips people up
- Hooks reading the working tree.
- Hooks as the only gate.
- Slow hooks.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
