# Integration Tests — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Your code + real infrastructure. Checks SQL, constraints, transactions, migrations, config.

## Isolation
rollback per test (fastest) · truncate/delete · database per test or worker (template) · unique data per test · random order

## Infrastructure
Testcontainers · CI service containers · same engine and version as production · start once per run · durability off

## What trips people up
- Mocked database in repository tests.
- SQLite in tests, PostgreSQL in production.
- Tests depending on leftovers.
- Container per test.
- Missing connection settings (foreign keys, time zone).

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
