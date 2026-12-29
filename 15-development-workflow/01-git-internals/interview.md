# Git Internals — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a commit?
2. What is a branch?
3. Does Git store diffs or snapshots?

## Intermediate

4. What are blobs and trees?
5. What is HEAD, and what is detached HEAD?
6. What is the reflog?

## Advanced

7. Why does rebasing change commit IDs, and why does that matter?
8. How does Git detect corruption?
9. Why are large binaries a problem in Git, and what do you do?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An immutable object with a tree ID, parent IDs, author, committer and message, named by its hash.

**2.** A movable reference: a file with one commit ID.

**3.** Snapshots; identical content is shared; packs add delta compression as an optimisation.

**4.** A blob holds file bytes; a tree maps names and modes to blob and tree IDs.

**5.** HEAD points to the current branch. Detached means it points directly at a commit.

**6.** A log of every position a reference had, used to recover commits after reset, rebase or amend.

**7.** Each commit's ID covers its parent's; new parents mean new commits. Others who have the old commits see diverging histories.

**8.** Every object's name is the hash of its content, and commits cover trees and parents. `git fsck` recomputes and compares.

**9.** Every version is stored in full and downloaded by every clone forever. Use Git LFS, object storage, or keep them out of the repository.

</details>
