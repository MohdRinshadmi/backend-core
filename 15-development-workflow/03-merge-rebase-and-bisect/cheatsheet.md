# Merge, Rebase and Bisect — Cheat Sheet

```bash
# update your own branch
git fetch origin && git rebase origin/main
git rebase -i origin/main                 # reorder, squash, reword (pick/squash/fixup/reword/drop)
git commit --fixup <sha> && git rebase -i --autosquash origin/main
git push --force-with-lease --force-if-includes

# integrate
git merge --no-ff feature                 # merge commit
git merge --squash feature && git commit  # one commit
git rebase main feature && git switch main && git merge --ff-only feature

# conflicts
git config --global merge.conflictStyle zdiff3
git config --global rerere.enabled true
git log --merge -p                        # commits touching the conflict
git rebase --abort | git merge --abort

# bisect
git bisect start <bad> <good>
git bisect run ./test.sh                  # 0 good, 1..127 bad (not 125), 125 skip
git bisect skip | git bisect log | git bisect reset

# undo
git revert <sha>                          # shared branches
git reflog && git reset --hard HEAD@{1}   # your own branch
```

| Method | Linear | IDs kept | Granularity on main |
|---|---|---|---|
| merge | ✘ | ✔ | every commit + merge |
| rebase | ✔ | ✘ | every commit |
| squash | ✔ | ✘ | one per PR |

Archaeology: `git log -S"str"` · `git log -L 10,20:f.ts` · `git blame -w -C -C` · `.git-blame-ignore-revs`.
