# Branching Strategies — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/branching.ts`. Why do conflicting hunks grow faster than branch lifetime?
2. Why does Git treat adjacent-line edits as a conflict?
3. In part 3, why does the merge queue need more CI runs?

## B. Build

4. Extend part 1: main deletes line 10 and the branch edits line 10. What does Git do?
5. Change part 2 so each developer merges main into their branch every day (without merging the branch into main). What happens to conflicts at merge time?
6. In part 2, make 50% of edits go to the 5 hottest files. How do the numbers change?
7. Write the branch protection rules for main as a list you could configure on GitHub.

## C. Reason

8. A feature needs three weeks of work. How do you do it without a three-week branch?
9. Your company has `develop`, `staging` and `production` branches, and staging always has things production does not. What do you propose?
10. Should every team use a merge queue?
