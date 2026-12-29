# Git Internals — Cheat Sheet

```bash
git cat-file -t <id>            # type of an object
git cat-file -p <id>            # pretty-print it
git hash-object file.txt        # ID the file would have
git ls-tree HEAD                # the root tree of HEAD
git rev-parse HEAD main~2       # resolve names to IDs
cat .git/HEAD                   # ref: refs/heads/main
cat .git/refs/heads/main        # a commit ID
git count-objects -vH           # loose and packed sizes
git fsck                        # verify every object
git reflog                      # where HEAD has been
git branch rescue HEAD@{3}      # name a lost commit
git gc                          # pack objects, prune old unreachable ones
```

| Object | Points to |
|---|---|
| commit | 1 tree, 0..n parents |
| tree | blobs and trees (by name and mode) |
| blob | nothing |
| tag | any object |

| Mode | Meaning |
|---|---|
| 100644 | file |
| 100755 | executable |
| 120000 | symlink |
| 040000 | tree (directory) |
| 160000 | submodule (commit) |

Revision syntax: `HEAD~2` (2nd ancestor via first parents) · `HEAD^2` (2nd parent of a merge) · `main@{yesterday}` · `HEAD@{1}` · `:/fix login` (latest commit whose message matches).
