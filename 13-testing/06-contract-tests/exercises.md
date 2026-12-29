# Contract Tests — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/contracts.ts`. Why does verification pass even though the consumer's example is Ann Lee and the provider returns Kim Park?
2. What would happen in the consumer test if the orders client also requested `/users/42/address`?
3. Why does v5 break both consumers?

## B. Build

4. Add a "user 99 does not exist" interaction to the orders contract expecting 404, and the provider state for it.
5. Add an array matcher ("each item looks like") and a contract for `GET /users?ids=1,2`.
6. Plan v4's rename as expand and contract: which provider versions, and when can `name` be removed?
7. Write a tiny broker: store contracts and verification results by version, and answer "can version X deploy?".

## C. Reason

8. The provider team wants to write the contracts themselves. What is lost?
9. Do contract tests replace API tests of the provider?
10. Your API is public with thousands of unknown clients. Do consumer-driven contracts help?
