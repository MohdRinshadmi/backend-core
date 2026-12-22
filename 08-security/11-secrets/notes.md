# Secrets Management — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Not in the code, not in the log, replaceable at any time. Best of all: none.

## Levels
Code (never) → `.env` (locally) → variable or file → secrets manager → identity with temporary access

## Rotation
Make known → use → wait → remove. Always with an overlap.

## Leak
Replace → invalidate → check use → clean up → find the cause

## What trips people up
- `git rm` deletes nothing from the history.
- A crash report often contains all environment variables.
- Rotation that has never been practised fails exactly when it is urgent.
- Forgotten copies: CI variables, laptops, old images, a wiki page.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
