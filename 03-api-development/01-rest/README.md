# Topic 01 — REST

> REST is a style for HTTP APIs: URLs name things, methods act on them, and each request stands alone.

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

A REST API is like a well-organised **library**.

- Every book has one fixed shelf address (the **URL**): `/books/42`.
- There are a few standard things you can do at any shelf (the **methods**): look, add, replace, remove.
- The librarian does not remember your last visit. You show your card each time (**stateless**).
- Popular books have copies at the front desk (**caching**).

Once you know how to borrow one book, you know how to borrow any book. That predictability is the whole point.

## The constraints

Roy Fielding described REST in 2000 by writing down what made the web scale:

1. **Client–server**: the two evolve separately.
2. **Stateless**: every request carries everything needed to serve it.
3. **Cacheable**: responses say whether they can be reused.
4. **Uniform interface**: resources, standard methods, self-describing messages, links.
5. **Layered**: proxies and gateways can sit in between.

Most "REST APIs" skip the links (HATEOAS) and are better described as "HTTP APIs with resources". That is normally fine.

## Designing URLs

| Do | Avoid |
|---|---|
| `GET /orders/42` | `GET /getOrder?id=42` |
| `POST /orders` | `POST /createOrder` |
| `GET /customers/7/orders` | `GET /customers/7/orders/42/items/3/product` |
| `POST /orders/42/cancel` | `PATCH /orders/42 {"action":"cancel"}` |
| `GET /orders?status=open&sort=-created_at` | `GET /open-orders-sorted` |

Plural nouns, one level of nesting, query parameters for filtering. Once an item has its own ID, give it a top-level URL.

## Shape of responses

```json
{
  "id": "ord_9f2",
  "status": "open",
  "total": { "amount": 4999, "currency": "GBP" },
  "customer_id": "cus_71",
  "created_at": "2026-01-31T09:30:00Z"
}
```

- Money is an integer in minor units with a currency. Floats cannot represent 0.1 exactly.
- Timestamps are ISO 8601 in UTC.
- Prefixed string IDs are self-describing and do not reveal how many orders you have.
- Wrap lists in an object, `{"data": [...], "next_cursor": "…"}`, so you can add fields later.
- **Do not return database rows directly.** Map to an explicit response type, or the next column you add, perhaps `password_hash`, becomes public.

## Code

```ts
type OrderRow = { id: string; status: string; total_pence: number; internal_notes: string; created_at: Date };

// The only route from storage to the outside world
const toOrder = (r: OrderRow) => ({
  id: r.id,
  status: r.status,
  total: { amount: r.total_pence, currency: "GBP" },
  created_at: r.created_at.toISOString(),
});
```

## Long-running work

```
POST /reports          → 202 Accepted, Location: /reports/8
GET  /reports/8        → 200 {"status":"processing"}
GET  /reports/8        → 200 {"status":"done","url":"…"}
```

## In production

- Write a short style guide: naming, errors, paging, dates, money. Check it automatically with a linter such as Spectral.
- Put a maximum on everything: page size, body size, number of `include`s.
- Accept an `Idempotency-Key` on every POST that creates something valuable (Module 01, Topic 16).
- Record route pattern, status, duration and client for every request. Use `/orders/:id`, not `/orders/42`, or your metrics will have a million series.

## Common mistakes

- Chatty design: 1 list call plus N detail calls. Offer `?include=customer`, or embed what most clients need.
- One endpoint whose meaning changes with flags in the body.
- Different naming and error formats on each endpoint. Consistency is worth more than perfection.

## Advantages and disadvantages

**Advantages**

- Predictable: learn one resource and you can guess the rest.
- Uses what HTTP already offers: caching, status codes, proxies, tooling.
- Works from any language, and can be tested with curl.

**Disadvantages**

- Screens that need many resources cause several round trips.
- Clients often receive more fields than they need.
- Actions such as "merge" or "approve" do not fit neatly.

## When to use it, and when not

**Use it when**

- Public APIs, CRUD-style systems, and clients you do not control.
- Data that benefits from HTTP caching.

**Avoid it when**

- Chatty internal calls with strict contracts: gRPC.
- Very different clients needing different shapes of connected data: GraphQL.
- Live two-way communication: WebSockets.

## Interview questions

**What makes an API RESTful?** Resource URLs, standard methods with their real semantics, statelessness and cacheability.

**REST or RPC?** REST when the domain is mostly things and the clients are many or unknown. RPC when it is mostly actions and you control both ends.

## Exercises

1. Design URLs for a library: books, copies, members, loans, returns, reservations.
2. Review `POST /users/7/update-email {"email":"…"}`.

<details><summary>Answers</summary>

1. `/books`, `/books/:id/copies`, `/members`, `POST /loans`, `POST /loans/:id/return`, `/reservations`. A loan is a resource in its own right, not only an action on a book.
2. `PATCH /users/7` is more uniform. But if changing an email triggers verification, a dedicated action is defensible.
</details>

## Summary

REST models a system as resources with stable URLs, uses standard methods with their real meaning, and keeps every request self-contained. Use plural nouns, shallow nesting, and an explicit response shape separate from your database rows. Consistency across endpoints matters more than theoretical purity.

## Quiz

1. Should URLs contain verbs or nouns?
2. Which status and header follow a successful creation?
3. Why not return database rows directly?
4. How should money be represented?
5. What does stateless mean for a REST server?

<details><summary>Quiz answers</summary>

1. Nouns. The method is the verb.
2. 201 with `Location`.
3. New or private columns would leak, and the API would be tied to the schema.
4. As an integer in minor units, plus a currency.
5. Each request contains everything needed to handle it.

</details>

## Runnable code

- [code/orders-api.ts](code/orders-api.ts): A small REST API: creation, explicit response shape, state conflicts, an action, and a long-running job

---

← [Module index](../) · [Errors and Validation](../02-errors-and-validation/) →
