# REST — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Design review
Take a public API you use (GitHub, Stripe, Spotify). Find five places where it follows the rules above and three where it does not. Explain why it might have chosen so.

## 2. Full CRUD with tests
Build `/books` and `/loans` on SQLite, with 404, 405, 409 and 422 handled. Write the tests first.

## 3. Async export
Implement `POST /exports` → 202 with progress, cancellation, and a download link that expires.

**Hint:** treat the export itself as a resource with a `status`.

## 4. Bulk endpoint
Design `POST /orders/bulk` for 1,000 orders. Decide between all-or-nothing and one result per item, and how a client retries safely.
