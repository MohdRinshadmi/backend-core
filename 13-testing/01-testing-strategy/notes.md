# Testing Strategy — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A suite must catch real bugs, run fast, fail only for real reasons, and point at the cause.

## Levels
unit (ms, one function) · integration (real DB/queue/HTTP) · end-to-end (whole system, few, critical journeys)

## Shapes
pyramid · trophy (more integration) · avoid the ice-cream cone

## Rules
test behavior, not structure · regression test for every bug, at the lowest level · do not test the framework · quarantine flaky tests

## What trips people up
- Most tests end-to-end.
- Everything mocked, wiring untested.
- Asserting internal calls.
- Living with flaky tests.
- Chasing coverage numbers.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
