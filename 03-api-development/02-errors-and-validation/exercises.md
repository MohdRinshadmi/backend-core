# Errors and Validation — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/schema.ts`. How many problems does one bad request report, and why is that useful?
2. Which errors should wake someone at night: 422, 409, 500, 429?
3. What does "parse, don't validate" mean?

## B. Build

4. Add an `optional()` wrapper to the code's schema library.
5. Add an `enumOf("open", "paid")` validator with the right type.
6. Turn a Postgres unique violation into a 409.
7. Validate query parameters, for example `?limit=20`.

## C. Reason

8. A name field only accepts `[A-Za-z ]+`. Who is excluded?
9. Your API checks that the email is free, then inserts. Two users sign up at once. What happens?
10. An error response contains `relation "users" does not exist at db-prod-3`. What is the harm?
