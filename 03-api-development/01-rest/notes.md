# REST — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
URL = thing. Method = what to do with it. Status = what happened.

## URL rules
- Plural nouns: `/orders`, `/orders/42`.
- One level of nesting: `/customers/7/orders`.
- Filters, sorting and paging go in the query string.
- Real actions: `POST /orders/42/cancel`.

## Response rules
- Same field style everywhere (`snake_case` or `camelCase`, choose one).
- Lists inside an object: `{ "data": [...], "next_cursor": … }`.
- Dates in ISO 8601 UTC. Money in minor units.
- An explicit mapping function per resource.

## Long jobs
`202` + status URL → client checks it → finished result has its own URL.

## What trips people up
- Nesting three levels deep.
- `200` with `{ "success": false }`.
- Exposing auto-increment IDs that reveal your sales numbers.
- Different error formats per endpoint.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
