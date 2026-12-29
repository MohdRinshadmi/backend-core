# Linting and Static Analysis — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Let tools find what tools can find: formatter for layout, linter for patterns, strict types for whole classes of bugs, CI as the gate.

## Rules
formatter owns style · `strict: true` + `noUncheckedIndexedAccess` · type-aware rules for promises and exhaustiveness · no `any` / `!` without reason · validate external data · baseline for new rules · errors, not warnings · repeated review comments → custom rules

## Numbers from the script
- Real tsc: 0/8 bugs loose, 6/8 strict, 8/8 with noUncheckedIndexedAccess.
- Custom rule: 1 floating promise found, awaited/void/catch ignored.
- Baseline: 300 old pass, 1 new fails, 10 fixed shrink it.

## What trips people up
- strict: false forever.
- Warning graveyards.
- Hooks as the only gate.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
