# REST — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Design URLs

**1.** `POST /users`, `DELETE /users/5`, `GET /users/5/orders`.

**2.** `/posts`, `/posts/:id`, `/posts/:id/comments` to list and create, `/comments/:id` to edit or delete, `/tags`, and `/posts?tag=node` to filter.

**3.** `PUT /posts/7/like` to like and `DELETE /posts/7/like` to undo. Both are idempotent.

**4.** `POST /projects/7/duplicate`, returning 201 with the `Location` of the new project.

## B. Build

**5.** The request is valid, but it conflicts with the order's current state.

**6.** Filter by customer, return the same shape as `/orders`, and answer 404 if the customer does not exist, rather than an empty list.

**7.** Split on commas, keep only names on an allow-list, and pick those from the **mapped** object, never from the row.

**8.** No, because `toOrder` lists its fields explicitly. If you used `{ ...row }`, it would.

## C. Reason

**9.** Three requests; `GET /orders/42?include=customer,products`; or a dedicated endpoint for the screen (backend for frontend). The second is a good default.

**10.** You cannot add paging information or totals without breaking every client.
