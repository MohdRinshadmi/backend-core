# Branching Strategies — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Measure your own repository
From `git log`, compute the lifetime of each merged branch (first commit to merge) and plot it against the number of conflicting files reported.

**Hint:** merge commits list both parents; `git merge-base` finds the branch point.

## 2. Real conflicts at scale
Replace part 2's model with real Git: generate a repository and branches, and count conflicts with `git merge-tree --write-tree`, which merges without touching the working directory.

## 3. A merge queue
Implement a small merge queue: approved PRs are queued, each is tested on main plus the PRs ahead, failures are removed, and batches of 4 are tested together with bisection on failure.

## 4. Backport bot
Write a script that, for each commit on main with a label `backport-2.4`, cherry-picks it to `release/2.4` and reports conflicts.
