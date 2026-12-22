# Event-Driven Architecture — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Announce facts. Let others decide what to do with them.

## Good names
Past tense, in the language of the business: `InvoicePaid`, `SeatReleased`. Not `InvoiceUpdated`.

## Inside and outside
- **Domain events** inside a module: many, free to change.
- **Integration events** for others: few, stable, documented.

## What receivers have to withstand
| Problem | Answer |
|---|---|
| Arrives twice | Remember `id`, or make the effect repeatable |
| Arrives in the wrong order | Compare `sequence`, ignore older ones |
| Is missing | Notice the gap, load the full state |
| Unknown field or type | Ignore it |
| Old version | Translate at the entrance (upcasting) |

## What trips people up
- "Loosely coupled" is true for the code, not for the meaning. If you change what `total` means, all receivers break.
- Deleting personal data is difficult when events are kept for ever.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
