# Unit Tests — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One piece of logic, no I/O, milliseconds. Arrange, act, assert. One behavior per test.

## Techniques
table-driven tests · boundary values (empty, 0, 1, limit, limit+1, negative, huge, missing) · inject clock, random, IDs · fake timers when you cannot

## Tools
node:test (`node --test`, `--watch`, `mock`) · Vitest · Jest

## What trips people up
- Only round, typical values.
- `Date.now()` inside the code.
- Many unrelated asserts per test.
- Shared state between tests.
- Testing private helpers.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
