# Monolith vs Microservices — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/boundaries.ts`. Which kinds of violation does it find?
2. A request needs four services, each 99.9% available. How many minutes of failure per 30 days?
3. Which of these is a good reason to split: slow tests; a video encoder that needs GPUs; untidy code?

## B. Build

4. Give each module in the script a list of modules it may use.
5. `orders` joins the `customers` table directly. Change it without splitting.
6. Plan to take `notifications` out of a monolith.
7. Run one codebase as two processes, API and worker.

## C. Reason

8. After splitting, the order page needs 14 calls. What went wrong, and what helps?
9. Team A changes a shared library with discount rules, and five services must be released. What is the problem?
10. "We need microservices to scale to 10,000 requests per second." Do you?
