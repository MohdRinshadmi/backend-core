# GraphQL — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is GraphQL?
2. How does it differ from REST?
3. What is a resolver?

## Intermediate

4. Explain N+1 in GraphQL.
5. How do you paginate?
6. How do you version a GraphQL API?

## Advanced

7. How do you protect a public GraphQL endpoint?
8. How do you cache?
9. Where does authorization belong?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A query language and runtime for APIs, where the client chooses the fields it receives.

**2.** One endpoint with a typed schema and client-defined responses, against many endpoints with fixed ones.

**3.** The function that provides the value of one field.

**4.** Each item's resolver runs its own query. Batching with DataLoader reduces them to one.

**5.** With connections: `first` and `after`, returning nodes and page info.

**6.** You normally do not. Add fields, mark old ones `@deprecated`, and watch usage per field.

**7.** Cost and depth limits, page limits, timeouts, rate limiting by cost, and persisted queries where possible.

**8.** Normalised caches in the client, persisted GET queries at the CDN, and entity caches behind the resolvers.

**9.** In the domain layer that loads objects, so that every path through the graph is covered.

</details>
