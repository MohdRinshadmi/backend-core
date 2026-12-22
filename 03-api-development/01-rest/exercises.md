# REST — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Design URLs

1. Improve: `POST /createUser`, `GET /user/delete/5`, `GET /getAllOrdersForUser?id=5`.
2. Design URLs for a blog with posts, comments and tags.
3. A user "likes" a post. Design it so that a double tap does no harm.
4. How do you offer "duplicate this project"?

## B. Build

5. Run `code/orders-api.ts`. Why does cancelling a shipped order return 409?
6. Add `GET /customers/:id/orders`.
7. Add `?fields=id,status` to reduce the response.
8. Add a column `margin` to the row type. Does it reach the client?

## C. Reason

9. A mobile screen needs the order, its customer and the products. Three options?
10. Your list endpoint returns a bare array. What is the problem a year later?
