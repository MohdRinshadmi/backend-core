# Topic 06 — GraphQL

> The client sends a query describing exactly the data it wants, and gets that shape back from one endpoint.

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

**REST is a restaurant with fixed menus.** You order menu 3 and receive soup, salad and dessert, even if you wanted only the soup. For something from menu 5, you order again.

**GraphQL is a buffet with a personal waiter.** You hand over one list: "soup, two of those rolls, and the sauce from that dish", and one plate comes back with exactly that.

The kitchen now has new worries. Somebody can write a list that empties the buffet (query cost). And a careless waiter walks to the counter once per roll rather than taking them all at once (N+1).

## The problem it solves

A mobile screen needs a user's name, their last three orders and each product's thumbnail. With REST that is several round trips (**under-fetching**), each returning fields nobody uses (**over-fetching**).

```graphql
query {
  user(id: "42") {
    name
    orders(first: 3) { nodes { total product { thumbnailUrl } } }
  }
}
```

## How it works

You publish a **schema**, and write a **resolver** for each field:

```graphql
type User { id: ID!  name: String!  orders(first: Int!, after: String): OrderConnection! }
type Query { user(id: ID!): User }
type Mutation { cancelOrder(id: ID!): CancelOrderPayload! }
```

The server parses the query, validates it against the schema, then walks the tree and calls resolvers. Each resolver receives its parent's result.

## The N+1 problem

Fetching 50 orders and each order's product runs 1 + 50 queries, because each `product` resolver runs alone. **DataLoader** fixes it. It collects every key requested in the same tick and does one batched query, caching per request.

The batch function must return results in the same order as the keys. And create a loader **per request**, or one user's data leaks to another.

## What you give up

| Concern | REST | GraphQL |
|---|---|---|
| HTTP caching | Built in, by URL | Mostly lost: everything is a POST |
| Cost per request | Predictable | One query can be enormous |
| Errors | Status codes | Often 200 with an `errors` array |
| Monitoring | Per URL | Must be per operation name |
| Authorization | Per endpoint | Per field or object |

## In production

- **Limit abuse**: query depth, computed cost, page sizes, timeouts. `friends { friends { friends …` is a denial of service.
- **Persisted queries**: the client sends a hash of a known query. Unknown ones are refused, and GETs become cacheable.
- Authorize in the domain layer, so every path to an object is covered.
- Evolve without versions: add fields, mark old ones `@deprecated`, watch usage per field.
- Return expected failures as typed payloads: `union CancelResult = Order | AlreadyShipped`.

## When to use it

Good for many different clients, deeply connected data, and frontend teams that iterate quickly. Poor for simple CRUD, file transfer, public APIs that need caching, and server-to-server calls.

## Common mistakes

- Mirroring database tables in the schema. Design it for what clients need.
- Writing resolvers without a loader, and noticing only with real data.
- Marking too many fields `!`. One failed lookup then removes the whole parent object.
- Checking permissions only on top-level queries.
- Alerting on HTTP status, though failures arrive as 200.

## Advantages and disadvantages

**Advantages**

- One request fetches exactly the data a screen needs.
- The schema is typed, documents itself and drives excellent tools.
- Fields can be added and retired individually, with no versions.

**Disadvantages**

- HTTP caching, status codes and URL-based monitoring mostly stop helping.
- The server must control query cost and solve N+1.
- More machinery than a simple API needs.

## When to use it, and when not

**Use it when**

- Several clients (web, iOS, TV) need different views of connected data.
- Frontend teams want to change screens without waiting for new endpoints.

**Avoid it when**

- Simple CRUD, file transfer, or server-to-server calls.
- Public APIs where cheap caching matters most.

## Interview questions

**Does GraphQL solve N+1?** It moves it from the client to the server, where batching can fix it.

**How do you rate limit it?** By computed query cost, not by request count.

## Exercises

1. Run the loader code and compare the query counts.
2. Why must the loader cache last only one request?

<details><summary>Answers</summary>

1. 51 versus 2.
2. Longer caching serves stale data, and can serve data authorized for someone else.
</details>

## Summary

In GraphQL the client describes the shape it wants and one endpoint returns it. The server publishes a typed schema and resolves each field with a function. Batch with DataLoader to avoid N+1, limit depth and cost, authorize in the domain layer, and evolve by adding fields.

## Quiz

1. What are the three operation types?
2. What is over-fetching?
3. What does DataLoader do?
4. Why create loaders per request?
5. How do you limit expensive queries?

<details><summary>Quiz answers</summary>

1. Query, mutation and subscription.
2. Receiving more data than you need.
3. It batches and caches loads within one request.
4. To avoid serving stale or another user's data.
5. By depth, calculated cost, page size, timeouts and persisted queries.

</details>

## Runnable code

- [code/dataloader.ts](code/dataloader.ts): The N+1 problem and a DataLoader written from scratch: 51 queries become 2

---

← [OpenAPI](../05-openapi/) · [gRPC](../07-grpc/) →
