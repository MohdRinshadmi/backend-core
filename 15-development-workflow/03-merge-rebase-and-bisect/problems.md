# Merge, Rebase and Bisect — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Bisect a performance regression
Make a history where one commit slows a function by 30%. Write a bisect script that measures, repeats to reduce noise, and decides good or bad.

**Hint:** compare with a baseline measured at the good commit, and use the median of several runs.

## 2. Find the PR that broke main, in CI
When main turns red, automatically bisect between the last green commit and the current head, and comment on the guilty pull request.

## 3. History linter
Reject pushes to a PR branch that contain commits whose message starts with "wip" or "fixup!" when the PR is marked ready, unless the merge method is squash.

## 4. Conflict statistics
From a repository's merge commits, list the files most often involved in conflicts (`git merge-tree` can recompute merges), and suggest splitting them.
