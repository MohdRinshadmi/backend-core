# OpenAPI — Cheat Sheet

```yaml
paths:
  /orders:
    get:
      operationId: listOrders
      parameters:
        - { name: limit, in: query, schema: { type: integer, minimum: 1, maximum: 100, default: 20 } }
      responses:
        "200":
          description: A page of orders
          content: { application/json: { schema: { $ref: "#/components/schemas/OrderList" } } }
components:
  securitySchemes:
    bearer: { type: http, scheme: bearer }
security: [{ bearer: [] }]
```

```bash
npx openapi-typescript openapi.yaml -o api.d.ts        # types
npx @stoplight/prism-cli mock openapi.yaml             # fake server
npx @stoplight/spectral-cli lint openapi.yaml          # style rules (needs a ruleset file)
oasdiff breaking old.yaml new.yaml                     # breaking changes
```

| Task | Tool |
|---|---|
| Docs page | Swagger UI, Redoc, Scalar |
| Typed client | openapi-typescript + openapi-fetch |
| Fuzz testing | Schemathesis |
