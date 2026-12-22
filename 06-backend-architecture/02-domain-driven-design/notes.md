# Domain-Driven Design — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Same words in the business and in the code, and borders where words change meaning.

## Strategic half
core domain (build it well) · supporting (keep it simple) · generic (buy it) · bounded contexts · context map

## Tactical half
value object → entity → aggregate → repository → domain event

## Relations between contexts
| Relation | Meaning |
|---|---|
| Customer–supplier | One delivers, the other may state wishes |
| Conformist | You take the other's model as it is |
| Anti-corruption layer | You translate |
| Shared kernel | A small common part, changed only together |
| Published language | A documented format for all |

## Finding the aggregate
"What must be true immediately after each change?" Only that goes inside.

## What trips people up
- Contexts are not layers, and not necessarily services.
- A repository exists per aggregate, not per table.
- Reading lists does not need aggregates. Query directly (Topic 10).

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
