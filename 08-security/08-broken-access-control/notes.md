# Broken Access Control — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Who is it? May they do this? **With this object?** The third question is the one that is forgotten.

## Three mistakes
| Mistake | Remedy |
|---|---|
| Foreign object (IDOR, BOLA) | `WHERE id = … AND owner = …` |
| Foreign field (mass assignment) | Pick fields by name, strict schema |
| Foreign function | No rule means 403 |

## Often forgotten
Lists · exports · nested objects · WebSocket messages · jobs · caches · old API versions

## Tenants
Data layer or row-level security, not memory.

## What trips people up
- With row-level security, the *owner* of the table is not filtered, unless you set `FORCE`. Let the application use another role.
- Connection pools: set the tenant with `SET LOCAL` inside the transaction, or the next request inherits it.
- A different response time for "foreign" and "does not exist" reveals the difference again.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
