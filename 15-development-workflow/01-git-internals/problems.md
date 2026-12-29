# Git Internals — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A tiny git
Implement `init`, `hash-object -w`, `cat-file -p`, `write-tree` (from a directory), `commit-tree` and `log` in TypeScript, compatible with real Git.

**Hint:** the script already has `writeObject`, `tree` and `commit`. Add reading and walking.

## 2. Pack file reader
Parse a `.pack` and its `.idx` file, including OFS_DELTA and REF_DELTA objects.

## 3. Find large blobs
Write a script that lists the 20 largest blobs in a repository's entire history, with the paths and commits they appear in.

**Hint:** `git rev-list --objects --all` piped into `git cat-file --batch-check`.

## 4. Lost work finder
List every commit that is in the reflog but not reachable from any branch or tag, with its message and date.
