# Merge, Rebase and Bisect — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** They were already on main. Only the feature commits are rewritten or combined; main's commits are untouched.

**2.** There are only 8 commits to search. But the answer is a 16-change commit, and you still have to find the bug inside it by hand.

**3.** Bob's branch still contains the old commits, and the remote now contains the new one. Merging joins both histories, so both versions of the same work are present.

## B. Build

**4.** A merge commit whose second parent is a straight line of rebased commits sitting on top of current main: a "semi-linear" history (GitLab offers it as a merge method).

**5.** Run the tests with a timeout in the script and `process.exit(125)` when the timeout fires.

**6.** `git rebase --onto origin/feature <old alice tip> feature` replays only Bob's commit on top of the new squashed commit. The duplicates go away. Plain `git pull --rebase` often does this automatically using the reflog of `origin/feature` (fork-point detection).

**7.** One full commit ID per line, with a comment, then `git config blame.ignoreRevsFile .git-blame-ignore-revs`. GitHub uses the file automatically.

## C. Reason

**8.** Bisect finds the guilty PR in a few steps, then you must search 1,500 lines by hand. Smaller PRs, or rebase merging with atomic commits, make the answer precise.

**9.** Rebasing your own unshared branch is safe and keeps history readable; the danger is rewriting shared commits. Ban force-pushes to shared branches and require `--force-with-lease`, not rebasing.

**10.** For long-lived branches (release branches, a big shared branch from another team), to record when they were integrated without rewriting commits others have.
