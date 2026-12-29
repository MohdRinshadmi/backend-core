# Test Data and Isolation — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A test's result must depend only on the code: not on order, other tests, or values it did not choose.

## Rules
every test builds its own data · factories with defaults and overrides · unique IDs (UUID or worker ID) · set fields you depend on · seed random data, print the seed · reset env, mocks, singletons

## What trips people up
- Shared mutable fixtures.
- Giant fixture files.
- Counters across workers.
- Random values in fields that matter.
- Unrestored globals.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
