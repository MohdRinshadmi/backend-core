# OpenAPI — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A contract that machines can read. Everything else follows from that.

## Skeleton
```
openapi, info
servers
paths → /orders/{id} → get → parameters, requestBody, responses, security
components → schemas, responses, parameters, securitySchemes
```

## Design first or code first
- **Design first**: agree, mock, then build. Needs contract tests.
- **Code first**: always accurate. Needs discipline in design.
- **Schemas in code**: one definition validates and documents. Usually the best of both.

## A good operation has
`operationId` · summary · every response including errors · examples · security · limits (`maxLength`, `maximum`)

## What trips people up
- `nullable: true` is 3.0. In 3.1 write `type: [string, "null"]`.
- A field missing from `required` becomes optional in clients.
- Path parameters must have `required: true`.
- Only documenting the happy path.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
