# Layers, Ports and Adapters — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Rules in the middle, tools at the edge, imports pointing inwards.

## Who may import whom
| From | May import |
|---|---|
| Core | Only itself |
| Adapters | Core |
| `main.ts` | Everything |

## Signs of a healthy core
- You can read it without knowing the framework.
- It has no `req`, no SQL, no `process.env`.
- Time and randomness come from outside.

## Kinds of test
- Core with fakes: many, and quick.
- Adapter against the real thing: few.
- The whole system: very few.

## What trips people up
- A result type (`{ ok: false, reason }`) suits expected failures. Exceptions suit the unexpected.
- "Check, then insert" through a port still has a race. Let the port report the conflict, as `add()` does.
- Types from an ORM used in the core pull the ORM in with them.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
