# Test Doubles — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Replace slow, costly or unpredictable dependencies. The double behaves the way the author believes the real thing does.

## Kinds
dummy (unused) · stub (canned answers) · spy (records) · mock (records, checked) · fake (working simple version)

## Rules
double at the boundaries · do not mock what you do not own · one shared suite for fake and real · fake the clock · prefer dependency injection

## What trips people up
- Mocking the database in repository tests.
- Mocks that return the expected answer.
- Asserting every internal call.
- Fakes that drift.
- Real sleeps in tests.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
