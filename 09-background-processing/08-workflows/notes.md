# Workflows — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Remember finished steps, then starting again costs nothing.

## Three forms
chain → next job in the same transaction
fan-out/fan-in → mark parts + lock + unique end
long process → durable execution

## Rules for workflow code
random, time, network: only inside steps · one effect per step · use the key · small results

## Changing the code
new ones start with the new version · old ones finish with the old one · or branch by stored version

## What trips people up
- "Exactly once" in advertising means: the *result* is stored once. The call may go out twice.
- A loop over 10,000 steps makes every replay slow. Divide it into child workflows.
- Renaming a step is a change too.
- A parent waits for ever if a child fails for good, unless you have decided otherwise.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
