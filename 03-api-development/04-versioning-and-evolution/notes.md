# Versioning and Evolution — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
The best version number is the one you never had to increase.

## Safe or breaking
- **Requests:** accept more → safe. Demand more → breaking.
- **Responses:** give more → safe. Give less, or something different → breaking.

## One core, many versions
```
v1 client → [upgrade request] → core (latest only) → [downgrade response] → v1 client
```
Each version step is one small function. A chain of them reaches any old version.

## Retiring
announce → headers and emails → measure by client → brownout → remove

## What trips people up
- A new enum value breaks clients with a strict `switch`.
- Changing the default sort order.
- "Nobody uses it" without measurements.
- Copying the whole codebase into `/v2`.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
