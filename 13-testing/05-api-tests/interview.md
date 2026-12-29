# API Tests — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an API test?
2. What status codes do you expect for missing auth, bad input and a missing resource?
3. Why use port 0?

## Intermediate

4. How do you test access control in an API?
5. How do you catch leaked fields?
6. How do you handle third-party APIs in API tests?

## Advanced

7. How do you test concurrency issues like double submits?
8. supertest or real HTTP?
9. How would you design an API test suite for a large service?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A test that sends real requests to the running app and checks status codes, headers and bodies.

**2.** 401, 400 (or 422), 404.

**3.** A free port is chosen for each server, so tests can run in parallel.

**4.** For each endpoint, try with another user's and another tenant's token, and expect 403 or 404. Generate these from a role and permission table.

**5.** Validate response bodies against the schema with no additional properties allowed.

**6.** Replace them with a stub server or fake adapter, intercept outgoing HTTP (MSW, nock), and cover the real API with contract tests and a few sandbox checks.

**7.** Send identical requests in parallel and check the invariant: one order, one charge, or a 409 for the loser.

**8.** Both go through routing, middleware and serialization. In-process is slightly faster. Real HTTP also tests the server and wire details.

**9.** Shared helpers for auth and clients, a database per worker, per-endpoint files covering auth, access, validation, success, errors and concurrency, schema validation by default, a smoke subset for deployed environments.

</details>
