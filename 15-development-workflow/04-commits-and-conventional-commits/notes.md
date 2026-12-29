# Commits and Conventional Commits — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One logical change per commit; a message that says why; a structured header so tools can compute versions and changelogs.

## Rules
atomic, builds, includes tests · imperative subject ≤ 72 chars, no period · blank line · body says why · footers: Fixes, Co-authored-by, BREAKING CHANGE · `type(scope)!: description` · fix → patch, feat → minor, breaking → major · check in CI

## Numbers from the script
- 3 of 8 messages pass the linter.
- 1.4.2 → 1.4.2 / 1.4.3 / 1.5.0 / 2.0.0 depending on commits; 0.7.3 + breaking → 0.8.0.
- Changelog from 8 real commits: breaking, features, fixes, performance.

## What trips people up
- "fix stuff".
- Breaking changes typed as fix.
- Mixed commits.
- Over-strict rules.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
