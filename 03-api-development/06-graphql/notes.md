# GraphQL — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Schema = what is possible. Query = what I want. Resolver = how to get one field.

## Schema language
- `String!` is never null; `[Order!]!` is a list, never null, with no null items.
- `type` for output, `input` for arguments, `enum`, `interface`, `union`.

## Execution
parse → validate against the schema → run resolvers from the top down → shape the JSON

## N+1 and its fix
One query for the list, then one per item. DataLoader waits until the end of the tick, then loads all keys with a single `IN` query.

## Errors
```json
{ "data": { "user": null }, "errors": [{ "message": "…", "path": ["user"] }] }
```
Partial success is normal. Expected failures fit better in the schema as a union type.

## What trips people up
- A null in a `!` field removes its parent as well, possibly the whole response.
- Authorization only on top-level queries: objects are reachable by other paths.
- Returning lists without a limit.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
