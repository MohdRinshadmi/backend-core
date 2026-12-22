# HTTP Status Codes — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Choose the code

1. A user signs up with an email that already exists.
2. The JSON body has a missing bracket.
3. The JSON is fine but `age` is -5.
4. A video export will take ten minutes.
5. The user is logged in but not an admin.
6. Your database is unreachable.

## B. Build

7. Run `code/retry.ts`. Make the server return 400 for `/flaky`. How many attempts happen now?
8. Add support for `Retry-After` given as a date.
9. Write an error class and one function that turns any error into a response. What does an unknown error become?
10. Redirect `/old` to `/new` permanently, keeping POST bodies.

## C. Reason

11. Your API returns `200 {"error":"not found"}`. Name three things that stop working.
12. After a release, 400s rise from 1% to 8% while 5xx stays flat. Is the release fine?
