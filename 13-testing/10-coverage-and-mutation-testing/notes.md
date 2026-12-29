# Coverage and Mutation Testing — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Coverage shows what ran during the tests. Mutation testing shows what the tests would notice if it were wrong.

## Rules
uncovered = untested, covered ≠ tested · branch over line coverage · look at uncovered changed lines · diff coverage or a ratchet, not a fixed target · mutate important logic · only changed code, only covering tests · each survivor: add a test or accept as equivalent

## What trips people up
- Coverage as a goal (Goodhart's law).
- Assertion-free tests that only raise the number.
- One-line conditions hiding branches.
- Whole-codebase mutation runs on every PR.
- Equivalent mutants counted as missing tests.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
