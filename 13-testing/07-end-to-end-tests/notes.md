# End-to-End Tests — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Whole journeys through the deployed system. Few, critical, reliable.

## Rules
poll with timeout, never sleep · unique data per test · record retries, quarantine flaky tests · trace IDs on requests · 5–20 critical journeys

## Where
ephemeral environments on PRs · smoke tests after deploy · synthetic monitoring in production

## What trips people up
- Too many end-to-end tests.
- Fixed sleeps.
- Shared accounts.
- Silent retries.
- Undebuggable failures.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
