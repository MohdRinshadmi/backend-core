# OpenAPI — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Read

1. Open the Swagger Petstore document in editor.swagger.io. Find one operation, its parameters and all responses.
2. In the cheat sheet, what happens when a client sends no `limit`?
3. What is the difference between `components/schemas` and `components/responses`?

## B. Build

4. Run `code/contract.ts`. What does the contract test report for the buggy handler?
5. Add a `POST /orders` operation to the script's route table.
6. Describe your HTTPeek project from Module 01 in OpenAPI.
7. Generate types and write a typed call.

## C. Reason

8. The docs say `total` is a number, and the API returns a string. How could this have been caught?
9. Should internal admin endpoints be in the public document?
10. A generated client has a method called `ordersOrderIdItemsGet`. Why, and what is the fix?
