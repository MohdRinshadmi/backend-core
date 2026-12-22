# Threat Modeling — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Draw first, then ask, then defend. Start where data crosses a trust boundary.

## STRIDE by part
| Part | Letters |
|---|---|
| User, foreign system | S, R |
| Process | all six |
| Store | T, R, I, D |
| Data flow | T, I, D |

## Risk
Likelihood × impact. Then fix, reduce, transfer or accept, each with an owner.

## Principles
Never trust the client · least privilege · deny by default · defence in depth · fail safely · keep the surface small

## What trips people up
- "Internal" is not a synonym for "trusted". After one break-in, the attacker is internal.
- Data from your own database was typed in by somebody once.
- An accepted risk without a date is a forgotten risk.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
