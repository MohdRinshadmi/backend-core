# GraphQL — Cheat Sheet

```graphql
query OrderPage($id: ID!, $n: Int = 3) {
  user(id: $id) {
    name
    orders(first: $n) { nodes { id total } pageInfo { hasNextPage endCursor } }
  }
}
mutation { cancelOrder(id: "42") { ... on Order { status } ... on AlreadyShipped { message } } }
fragment Card on Product { id name thumbnailUrl }
```

```bash
curl https://api.example.com/graphql -H 'Content-Type: application/json' \
  -d '{"query":"query($id:ID!){user(id:$id){name}}","variables":{"id":"42"}}'
```

| Protection | Example |
|---|---|
| Depth | 8 levels |
| Cost | 1,000 points per query |
| Page size | `first` up to 100 |
| Known queries only | Persisted queries |
| Introspection | Limit in production for private APIs |
