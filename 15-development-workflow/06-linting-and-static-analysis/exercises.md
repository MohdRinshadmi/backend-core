# Linting and Static Analysis — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/static-analysis.ts`. Which strict flag catches the missing switch case, and what is the error?
2. Why does the custom rule not flag `[1, 2].forEach(async ...)`? Is that code safe?
3. Why does the baseline key not include line numbers?

## B. Build

4. Add a ninth bug file that `strict + noUncheckedIndexedAccess` still misses. (Hint: `as`, `!` or `any`.)
5. Extend the custom rule to flag async functions passed to `forEach`.
6. Write a custom rule that forbids `process.env` outside `config.ts`, using the AST.
7. Make the baseline per rule, and print the count per rule so the team can see progress.

## C. Reason

8. Your team wants to turn on `strict: true` in a 200,000-line codebase. How do you do it?
9. Prettier or ESLint style rules?
10. Should lint run in a pre-commit hook, in CI, or both?
