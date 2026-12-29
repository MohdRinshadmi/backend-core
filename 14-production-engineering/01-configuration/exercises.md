# Configuration — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/config.ts`. Which of the six mistakes would you find first in production, and how?
2. Why does the schema not report `ENABLE_EMAILS=false` as an error?
3. In part 3, why does the unguarded run fail for a little longer than 200 s?

## B. Build

4. Add a `secret` flag to the schema and print the effective configuration at startup with secrets shown as `****`.
5. Add a rule that `DB_POOL_MAX × expected instances` must not exceed the database's `max_connections`. Where does the instance count come from?
6. Make part 3's guarded reload also reject a change of more than 10× from the current value.
7. Write a lint check (a grep is fine) that fails CI if `process.env` appears outside `config.ts`.

## C. Reason

8. A colleague wants defaults for every setting "so the app always starts". What do you answer?
9. Should feature flags live in the same schema as the database URL?
10. Staging and production differ in 40 settings. What is the risk, and what do you do?
