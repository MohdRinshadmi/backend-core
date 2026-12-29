# Docker Compose — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/compose.ts`. Why does `depends_on: db` fail just like having no `depends_on` at all?
2. Why does the API need retries, even with `service_healthy`?
3. Why do three rows survive `stop` + `start` without any volume?

## B. Build

4. Add a `seed` service to the script's stack that runs after `migrate` and before `api`. Print the new waves.
5. Change the scenario so the database restarts 2 s after the API connected. Which strategies survive that?
6. Write a compose file for an API, Postgres, Redis and a mail catcher (Mailpit) that only starts with `--profile tools`.
7. Write the healthcheck for a Node API that has a `/health` endpoint, in an image without `curl`.

## C. Reason

8. A developer on a Mac complains that tests are three times slower in Compose than natively. Where do you look?
9. Your compose file publishes Redis as `"6379:6379"` on a cloud VM. What can happen?
10. Your team wants to deploy the product with Compose on one large VM. What questions do you ask?
