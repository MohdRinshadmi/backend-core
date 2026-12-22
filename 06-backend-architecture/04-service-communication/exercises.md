# Service Communication and API Gateways — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/gateway.ts`. Why is the parallel version about as slow as its slowest call?
2. What does the page show when reviews are down, and when the product is down?
3. Synchronous or asynchronous: checking a password; sending an invoice; converting a video; looking up a delivery price?

## B. Build

4. Add a one-minute cache for the last good reviews to the gateway.
5. Replace `GET /products/:id` in a loop with a batch.
6. In the script, what does a service do when the deadline has passed?
7. Write a middleware that creates or takes over a request ID and passes it on.

## C. Reason

8. The order service calls the customer service for the name on each page. It is down for an hour. What do you change?
9. A page makes 20 calls, each with 1% slower than 1 s. How often is the page slow?
10. The gateway team has become the bottleneck, as every new field needs a change there. What now?
