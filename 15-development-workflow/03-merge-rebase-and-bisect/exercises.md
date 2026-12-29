# Merge, Rebase and Bisect — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/history.ts`. Why are `fix: typo in a` and `chore: bump deps` the same IDs in all three results?
2. Why does bisect on the squashed history need only 3 runs, and why is that not good news?
3. In part 3, why does Bob's log contain `alice 1` and `alice 2` as well as the squashed commit?

## B. Build

4. Add a fourth integration: `git rebase` followed by `git merge --no-ff`. What does the graph look like?
5. Change part 2's check script so it skips commits where the tests take longer than 1 s.
6. In part 3, make Bob rebase onto the new `origin/feature` instead of merging. Use `git rebase --onto`. Does the duplicate go away?
7. Write a `.git-blame-ignore-revs` for a repository where one commit reformatted every file.

## C. Reason

8. Your team squashes every PR, and PRs average 1,500 lines. What happens when you bisect a regression?
9. A colleague says rebasing is dangerous and should be banned. What do you answer?
10. When is a merge commit on main useful?
