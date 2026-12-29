# Property-Based Testing — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
State a rule that holds for every valid input. A library generates many inputs, finds one that breaks the rule, and shrinks it to the smallest failing case.

## Rules
round trip · invariant · oracle · idempotence · metamorphic · never crashes · generate valid inputs, include nasty values · start small, grow · print the seed · keep every shrunk failure as an example test

## What trips people up
- Restating the implementation as the property.
- Generators that never make the hard values.
- Filtering instead of generating valid inputs.
- Unreplayable failures (no seed).
- A shrunk case is a local minimum, not always the smallest.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
