# Feature Flags — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/flags.ts`. Why is the flicker count close to 1 − 0.9²⁰ − 0.1²⁰ of the users?
2. In part 3, why is the per-flag overlap about 10% of the first group, not 0?
3. In part 5, which part of the 2,100 failed checkouts could monitoring still remove?

## B. Build

4. Add targeting rules: enabled for `plan === "beta"`, for country `NZ`, then 10% of everyone else.
5. Add multivariate flags: a user lands in variant A (45%), B (45%) or control (10%), stably.
6. Write a flag client that polls rules every 30 s, keeps the last good rules on failure, and uses code defaults before the first load.
7. Add an `expires` date to each flag and a CI script that fails when a release flag is past it.

## C. Reason

8. A flag hides a feature that also needs a new database column. In what order do you do things?
9. Should a kill switch be on the same flag service as release flags?
10. A product manager wants to keep a flag "just in case" forever. What do you say?
