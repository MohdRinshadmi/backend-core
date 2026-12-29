# Git Internals — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A content-addressed database of immutable snapshots, plus movable references.

## Facts
blob = bytes · tree = names → IDs · commit = tree + parents + metadata · ID = SHA-1("type size\0content") · branch = file with a commit ID · HEAD = pointer to a branch (or a commit: detached) · reflog = history of references · index = the next commit's tree

## Numbers from the script
- Hand-hashed blob = `git hash-object`.
- 53 snapshots with a 1 MB file: 1 blob, 1.02 MB on disk.
- A branch: 41 bytes.
- Changing one old message: every later ID changes.

## What trips people up
- "Git stores diffs."
- Detached HEAD commits.
- Rewriting shared history.
- Uncommitted work is not in the reflog.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
