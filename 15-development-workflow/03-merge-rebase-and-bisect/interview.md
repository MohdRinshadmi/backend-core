# Merge, Rebase and Bisect — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between merge and rebase?
2. What does squash merge do?
3. How do you undo a commit that is already on main?

## Intermediate

4. When should you not rebase?
5. What is `--force-with-lease`?
6. How does `git bisect` work?

## Advanced

7. Which merge strategy would you set for a team's main branch, and why?
8. Why do atomic commits make debugging easier?
9. You rebased and lost your work. How do you get it back?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Merge adds a commit with two parents and keeps existing commits; rebase replays commits on a new base as new commits, giving a linear history.

**2.** Combines all of a branch's changes into one new commit on the target branch.

**3.** `git revert <sha>`, which adds an inverse commit; never reset a shared branch.

**4.** When others have based work on the commits: they would get duplicates and diverging histories.

**5.** A force-push that only succeeds if the remote branch is where you last saw it, so you do not overwrite others' new commits.

**6.** Binary search between a good and a bad commit, testing the middle each time; `bisect run` automates it with a script's exit code.

**7.** Usually squash and merge with small PRs (one revertible commit per PR, linear history), or rebase and merge if commits are curated; merge commits for long-lived branches.

**8.** Each commit is one change that builds, so bisect lands on a commit that explains the bug, and reverts are precise.

**9.** `git reflog` shows where the branch was before the rebase; `git reset --hard <that entry>` or create a branch there.

</details>
