# REST — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is REST?
2. What is a resource?
3. Give good URLs for listing and creating orders.

## Intermediate

4. How deep should URLs be nested?
5. How do you model an action such as "cancel"?
6. How do you design a long-running operation?

## Advanced

7. What is HATEOAS, and why is it rare?
8. REST, GraphQL or gRPC for a new product?
9. How do you stop an API from becoming inconsistent across ten teams?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An architectural style: resources identified by URLs, changed through standard methods, with stateless requests.

**2.** Anything with an identity that clients care about: a user, an order, a report.

**3.** `GET /orders` and `POST /orders`.

**4.** One level, where the child depends on the parent. After that use the child's own top-level URL.

**5.** As a POST to a sub-resource of the thing, like `/orders/42/cancel`, or as creating a cancellation record.

**6.** Return 202 with a job URL that the client can poll, or notify by webhook.

**7.** Responses include links that tell the client what it can do next. Most clients are written against documentation, so the extra data is seldom used.

**8.** REST for public and simple APIs, GraphQL for varied frontends over connected data, gRPC between internal services. Mixing is normal.

**9.** A written style guide, automatic linting of OpenAPI files, shared libraries for errors and paging, and a light design review.

</details>
