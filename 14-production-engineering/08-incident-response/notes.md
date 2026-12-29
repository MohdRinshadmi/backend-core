# Incident Response — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Stop the harm first, understand it later, learn from it always.

## Rules
severity scale · cheap to declare · one IC who does not debug · one channel · mitigate first: what changed, can we undo it · record the timeline · regular status updates · blameless postmortems · several contributing factors · owned, tracked action items · sustainable on-call

## Numbers from the script
- Diagnose first: median 54 min, 1,205 hours total. Roll back first: median 6 min, 426 hours.
- Example: detect 8, acknowledge 7, mitigate 29, resolve 101 minutes.
- One 10-hour outage raised the mean while median and p90 improved.

## What trips people up
- Debugging before rolling back.
- IC who debugs.
- "Be more careful" action items.
- MTTR averages.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
