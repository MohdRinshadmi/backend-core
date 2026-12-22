# Topic 05 — OpenAPI

> OpenAPI is a machine-readable description of an HTTP API. From one file you get documentation, client SDKs, mocks, validation and contract tests.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

An OpenAPI file is an **architect's blueprint**.

From one drawing, the builder builds, the electrician plans cables, the buyer takes a virtual tour (a **mock**), and the inspector checks that the finished house matches (**contract tests**). Nobody has to ask "how wide is the door?"

But a blueprint is only useful while it matches the building. If someone moves a wall and does not update the drawing, everybody who trusts it gets hurt.

## What it looks like

```yaml
openapi: 3.1.0
info: { title: Orders API, version: 1.4.0 }
paths:
  /orders/{id}:
    get:
      operationId: getOrder            # becomes the SDK method name
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        "200":
          description: The order
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Order" }
        "404": { $ref: "#/components/responses/NotFound" }
      security: [{ bearer: [orders:read] }]
components:
  schemas:
    Order:
      type: object
      required: [id, status, total]
      properties:
        id: { type: string, examples: [ord_9f2] }
        status: { type: string, enum: [open, paid, cancelled] }
        total: { type: integer, description: Minor units }
  responses:
    NotFound:
      description: No such order
      content:
        application/problem+json:
          schema: { $ref: "#/components/schemas/Problem" }
```

The file above omits the `Problem` schema and the `bearer` security scheme, which a complete document must define. Version 3.1 aligns its schemas with standard JSON Schema.

## Design first or code first?

| | Design first | Code first |
|---|---|---|
| Source of truth | The YAML | The code |
| Strength | Teams agree before building; frontend uses a mock | Cannot drift from the implementation |
| Weakness | Drifts unless tested | The design is an accident of the code |
| Good for | Public APIs, several teams | Small teams, internal APIs |

A good middle way is to define schemas in code (Zod, TypeBox) and generate OpenAPI from the same objects that validate requests at runtime. The docs then cannot disagree with the behaviour.

## What to do with it

- **Docs**: Swagger UI, Redoc, Scalar
- **Clients**: `openapi-typescript`, `openapi-generator`
- **Mocks**: Prism
- **Lint**: Spectral, to enforce your naming rules
- **Breaking changes**: `oasdiff` in CI
- **Fuzzing**: Schemathesis generates requests from the spec and looks for crashes

## In production

- Serve the document at a fixed URL such as `/openapi.json`, and publish the docs on each release.
- Run three checks in CI: lint, breaking changes, and contract tests against a running server.
- Generate the frontend's client in the same pipeline, so a changed field fails to compile instead of failing for users.
- Keep examples valid: check them against their schemas.

## Common mistakes

- Documenting only 200 responses. Clients need the errors most.
- Missing `operationId`, which gives generated methods names like `ordersIdGet2`.
- No examples. Most readers look at them first.
- Publishing internal endpoints in the public document.

## Advantages and disadvantages

**Advantages**

- One file gives documentation, clients, mocks, validation and tests.
- Frontend and backend can work in parallel from an agreed design.
- Breaking changes can be detected automatically.

**Disadvantages**

- Large files are long and repetitive to write by hand.
- Drifts from reality unless generated or tested.
- Generated clients vary in quality.

## When to use it, and when not

**Use it when**

- Any HTTP API used by another team, another company, or your own frontend.

**Avoid it when**

- GraphQL and gRPC have their own schema languages.
- Event-driven APIs: look at AsyncAPI.
- A two-endpoint internal tool with one user.

## Interview questions

**How do you stop docs going stale?** Generate them from the validating schemas, or run contract tests that compare live responses with the spec.

**OpenAPI versus JSON Schema?** JSON Schema describes data. OpenAPI describes a whole HTTP API and uses JSON Schema inside.

## Exercises

1. Describe the HTTPeek mini-project (Module 01, Topic 01) in OpenAPI and open it in Swagger Editor.
2. Generate TypeScript types from it and call an endpoint with them.

<details><summary>Answers</summary>

1. Start with `/status/{code}` and give `code` a minimum and maximum.
2. `npx openapi-typescript openapi.yaml -o types.ts`.
</details>

## Summary

OpenAPI describes an HTTP API in YAML or JSON: paths, parameters, schemas, responses, security. Its value comes from automation, so keep it true by generating it from the schemas that validate requests, or by testing real responses against it. Describe errors as carefully as successes.

## Quiz

1. What does OpenAPI describe?
2. Which field names the generated client method?
3. What does `$ref` do?
4. What is the main risk of a hand-written spec?
5. What can you do with a spec before the backend exists?

<details><summary>Quiz answers</summary>

1. An HTTP API: its paths, inputs, outputs and security.
2. `operationId`.
3. Reuses a definition from elsewhere in the document.
4. It drifts away from the real behaviour.
5. Run a mock server from it.

</details>

## Runnable code

- [code/contract.ts](code/contract.ts): One route table that generates the OpenAPI document and checks live responses against it, catching a drifting handler

---

← [Versioning and Evolution](../04-versioning-and-evolution/) · [GraphQL](../06-graphql/) →
