# Errors and Validation — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why validate on the server if the frontend already does?
2. What belongs in an error response?
3. 400 or 422?

## Intermediate

4. How do you prevent mass assignment?
5. How do you handle unexpected errors?
6. Should unknown fields be rejected?

## Advanced

7. How do you keep validation, types and documentation consistent?
8. Where do business rules belong?
9. How can validation itself be attacked?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Anyone can call the API directly. Frontend validation is only for convenience.

**2.** A correct status, a stable code, a readable message, the fields concerned, and a request ID.

**3.** 400 for malformed requests, 422 for well-formed ones with invalid values. Be consistent.

**4.** Build the update from an allow-list of fields, never from the raw body.

**5.** Catch them in one place, log everything, return a generic 500 with the request ID.

**6.** In requests, rejecting finds typos early. In responses, clients should ignore them so the server can evolve.

**7.** Derive all of them from one schema definition.

**8.** In the domain layer, with typed errors that the HTTP layer translates into statuses.

**9.** Huge arrays, deep nesting, catastrophic regular expressions, and expensive checks before cheap ones. Limit size first.

</details>
