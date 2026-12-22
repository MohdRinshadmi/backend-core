# CQRS — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/cqrs.ts`. Why does the list lack the new order right after the command?
2. Command or query: `GET /orders`; `POST /orders/7/cancel`; a search by POST; "mark as read"?
3. Why does the script's projection survive a crash without double counting?

## B. Build

4. Add the column `last_order_at` to the customer overview, for old orders as well.
5. Build a list "best-selling products" as a second projection.
6. Split an `OrderService` with 25 methods.
7. Rebuild a projection while users keep working.

## C. Reason

8. The shop checks the stock in the reading copy before accepting an order. What can happen?
9. A team wants CQRS with Kafka and Elasticsearch for an application with 200 users. What do you say?
10. A projection has stopped at event 5,012 because of an error. The lists are getting older. What do you do?
