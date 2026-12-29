# Pull Requests and Code Review — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/review.ts`. Why does `src/payments/fees.sql` go to @org/payments and not @org/dba in the correct file?
2. In part 2, why are 400-line and 200-line PRs equal in this model? What would make them differ in reality?
3. Which of the bot's six comments could a human reviewer not have known without reading the code?

## B. Build

4. Add support for `!pattern`-free sections and email owners (`dev@example.com`) to the CODEOWNERS parser, and a check that warns when a line is shadowed by a later broader line for all files.
5. Change part 2's model so reviewers also get tired across PRs reviewed in a row. How does it change the result?
6. Add a bot rule: if `package.json` changes but the lockfile does not, comment.
7. Write a pull request description for a change that adds rate limiting to the login endpoint.

## C. Reason

8. A reviewer leaves 40 comments, 35 of them about naming and style. What should the team change?
9. Should a senior engineer's PR need review?
10. A PR has to be 1,500 lines (a generated client). How do you make it reviewable?
