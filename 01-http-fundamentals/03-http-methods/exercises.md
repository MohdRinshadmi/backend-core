# HTTP Methods — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Choose the method

1. Create a blog post; the server picks the ID.
2. Save a user's settings page, sending every setting.
3. Rename a file, leaving everything else as it is.
4. Check whether a 4 GB video has changed, without downloading it.
5. Resend an invoice email.

## B. Build it

6. Run `code/methods.ts`, then add `HEAD` support. What may the response not contain?
7. Make `OPTIONS /users/:id` list the allowed methods.
8. Return `404` for PATCH on a user that does not exist, but let PUT create it. Why is the difference reasonable?
9. Stop a PATCH from setting `role`.

## C. Reason about it

10. A mobile app loses signal during `PUT /cart` and retries automatically. Is that safe? What about `POST /orders`?
11. Is `PATCH {"op":"increment","field":"views"}` idempotent?
12. Why should a search with a very long filter use POST, and what do you lose?
