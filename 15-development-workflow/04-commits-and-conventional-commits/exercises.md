# Commits and Conventional Commits — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/commits.ts`. Why does the breaking change appear twice in the changelog?
2. Why is `0.7.3 + feat!` → 0.8.0 and not 1.0.0?
3. Why would a changelog leave out `refactor` and `test` commits?

## B. Build

4. Add a rule to the linter: the scope, if present, must be one of a configured list.
5. Add `revert:` support: a revert of a `feat` that has not been released yet should remove that feature from the changelog.
6. Make the changelog link each commit to `https://github.com/org/repo/commit/<sha>` and each issue to its page.
7. Add a "pre-release" mode: 2.0.0 becomes 2.0.0-rc.1, then 2.0.0-rc.2.

## C. Reason

8. Your team squashes PRs. Where do you enforce Conventional Commits, and why there?
9. Someone marks a database column removal as `chore`. What could go wrong for users of the API?
10. Is it worth using Conventional Commits for an internal service deployed 20 times a day?
