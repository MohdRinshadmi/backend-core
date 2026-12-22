# Layers, Ports and Adapters — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Sort it

1. Name the layer for each: reading a JWT; "a user may have five devices"; a Redis call; turning a result into JSON.
2. Which imports are wrong in `core/place-order.ts`: `./order`, `pg`, `node:crypto`, `express`, `./ports`?
3. Run `code/ports-and-adapters.ts`. Which lines run against both stores?

## B. Build

4. Add a command-line adapter that registers a user.
5. Add the rule "no more than 100 signups per day" and test it without waiting.
6. Break the memory store so that it ignores upper and lower case wrongly. What tells you?
7. Two writes in one use case must be atomic. How, without SQL in the core?

## C. Reason

8. A team has 40 interfaces, each with one class. What do you suggest?
9. "With ports we could change from Postgres to MongoDB in a day." Is that true?
10. A use case returns `email_taken`. Who decides that this means 409?
