# Topic 01 — Git Internals

> Git is a small database of snapshots, named by their content, with a few movable labels on top. Once you see that, commands that seemed magic (rebase, reset, reflog, cherry-pick) become simple operations on that database.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A photo album with sticky notes.**

Every commit is a photo of the whole project at one moment, glued in for good, with a note saying which photo came before it. Photos are never edited, only added. Branches are sticky notes pointing at a photo ("main is here", "my-feature is here"), and moving a branch means moving a sticky note. If two photos show the same chair, the album keeps one copy of the chair and points to it twice.

## Why learn the internals

Most Git confusion ("I lost my commits", "why did rebase change all the hashes?", "what does detached HEAD mean?") comes from a wrong mental model: thinking Git stores **changes**, or that branches **contain** commits. Git stores **snapshots**, and branches are **pointers**. Every topic in this module builds on that.

## Four kinds of objects

Everything in `.git/objects` is one of four types, each stored as `<type> <size>\0<content>`, zlib-compressed, and **named by the SHA-1 hash of those bytes**:

| Object | Holds | Example content |
|---|---|---|
| **blob** | A file's bytes. No name, no permissions | `hello, git\n` |
| **tree** | A directory: names, modes and IDs of blobs and trees | `100644 hello.txt <blob id>` |
| **commit** | A tree ID, parent commit IDs, author, committer, message | `tree 4b82…`, `parent 6c49…` |
| **tag** | An annotated tag: object ID, tagger, message, optional signature | `object 6c49…` |

From the script, a blob hashed by hand matches Git exactly:

```
our hash:  94bab17c85ac96c4dd0cfcb7a16f22f6862733eb
git's:     94bab17c85ac96c4dd0cfcb7a16f22f6862733eb
```

```ts
const store = Buffer.concat([Buffer.from(`blob ${content.length}\0`), content]);
const id = createHash("sha1").update(store).digest("hex");
// written to .git/objects/94/bab17c... as deflate(store)
```

The script then writes two trees and two commits by hand, writes a commit ID into `.git/refs/heads/main`, and the real Git reads them: `git log` shows both commits, `git show HEAD:hello.txt` prints the file, and `git fsck --strict` finds no errors. There is nothing more to a commit than that.

Newer repositories can use SHA-256 (`git init --object-format=sha256`). The idea is the same.

## Content addressing

Because an object's name is the hash of its content:

- **The same content is stored once.** In the script, `README.md` is unchanged in the second commit, so both trees point to the same blob.
- **Objects never change.** Change one byte and you have a different object with a different name.
- **Integrity is built in.** A commit's ID covers its tree, which covers every file, and its parents, which cover the whole history. If any byte anywhere is corrupted, the hashes do not match, and `git fsck` reports it.

## Snapshots, not diffs

Each commit points to a **full tree**, not a list of changes. Diffs are computed when you ask (`git diff`, `git log -p`). Snapshots are cheap because unchanged files are the same blobs. From the script, a repository with a 1 MB file (random, so it does not compress) and 50 commits that each change a small counter file:

| | |
|---|---|
| Commits, each a full snapshot including the 1 MB file | 53 |
| Distinct blobs for the 1 MB file | **1** |
| All objects on disk | **1.02 MB**, not 53 MB |

When Git packs objects (`git gc`, and on every push and fetch), it also stores similar blobs as deltas against each other inside the pack file. That is a storage optimisation; the model is still snapshots.

## References: branches, HEAD, tags

A **branch** is a file containing a commit ID:

```
$ cat .git/refs/heads/main
6c499dc2...  (40 hex characters and a newline: 41 bytes)
```

From the script, creating 1,000 branches copied no files: each is a 41-byte file. Creating, deleting and switching branches is cheap, which is why Git workflows use them freely. (Repositories with many references keep them in `.git/packed-refs`, or in the newer reftable format.)

- **HEAD** is a reference to a reference: `ref: refs/heads/main`. When you commit, Git writes the new commit and moves the branch HEAD points to.
- **Detached HEAD**: HEAD contains a commit ID directly instead of a branch name. New commits are not on any branch, and are easy to lose when you switch away (until you create a branch for them).
- **Tags** are references that do not move. Annotated tags point to a tag object with a message and signature.
- **Remote-tracking branches** (`origin/main`) are references updated by `fetch`, recording where the remote's branches were last time you looked.

## History is a hash chain

A commit's ID covers its parent's ID. From the script, changing only the capitalisation of the first commit's message:

```
first:  faaff4d -> 8d83307
second: 6c499dc -> c23be96   (nothing in it changed except its parent's ID)
```

Every later commit gets a new ID. This is why "rewriting history" (rebase, amend, filter-repo) creates **new** commits rather than changing old ones, and why rewriting commits others have already fetched causes trouble: they still have the old ones, and Git sees two different histories. Topic 03 covers when rewriting is fine.

## Nothing is lost (for a while)

Commands like `reset`, `rebase` and `commit --amend` only create new objects and move references. The old commits are still in the object database. The **reflog** records every position a reference had:

```bash
git reflog                      # where HEAD has been
git reset --hard HEAD@{2}       # go back to where you were two moves ago
git branch rescue 1a2b3c4       # give a lost commit a name again
```

Unreachable objects are deleted only by garbage collection, after the reflog entries expire (90 days by default for reachable entries, 30 for unreachable). Uncommitted changes are different: `reset --hard` and `checkout -- file` really do throw them away.

## The index

Between the working directory and the repository sits the **index** (staging area, `.git/index`): the tree that the next commit will have. `git add` writes blobs and records them in the index; `git commit` turns the index into tree objects and a commit. This is why you can commit part of your changes (`git add -p`), and why hooks and tools like lint-staged (Topic 07) work on staged content.

## In practice

- Think of every command as "which objects does it create, and which references does it move?"
- Use the reflog before panicking.
- Do not commit large binaries that change often: every version is a new blob that every clone downloads forever. Use Git LFS or object storage.
- Never commit secrets: removing them later means rewriting history, and every clone already has them (Module 08, Topic 11). Rotate the secret.

## Common mistakes

- Believing Git stores diffs, and that branches contain commits.
- Committing in detached HEAD and switching away.
- Assuming `reset --hard` lost commits (it did not) or did not lose uncommitted work (it did).
- Rewriting commits that others have already pulled.
- Large generated or binary files in the repository.

## Advantages and disadvantages

**Advantages**

- Integrity: any corruption is detected.
- Cheap branches and fast local operations.
- Every clone is a full backup with full history.

**Disadvantages**

- Large binary files are stored in full for every version.
- Rewriting history changes identities, which complicates collaboration.
- The model is simple, but the command line hides it.

## When to use it, and when not

**Use it when**

- Always, for source code and text. Understanding the model makes every other workflow topic easier.

**Avoid it when**

- Large, frequently changing binaries (media, datasets, build outputs): use Git LFS, object storage or an artifact repository.

## Interview questions

**What is a Git commit?** An immutable object containing the ID of a tree (a full snapshot of the project), the IDs of its parent commits, author and committer information and a message. Its ID is the hash of that content, so it identifies the whole history up to that point.

**What is a branch in Git?** A movable reference: a small file containing the ID of one commit. Committing on a branch moves it to the new commit. Creating a branch copies nothing.

## Exercises

1. Two files in different folders have identical content. How many blobs does Git store?
2. You ran `git reset --hard HEAD~3` by mistake. How do you get the commits back?

<details><summary>Answers</summary>

1. One. Blobs are named by content; the two trees both point to it.
2. `git reflog` shows the commit HEAD was on before the reset. `git reset --hard <that id>` (or `HEAD@{1}`).
</details>

## Summary

Git stores four kinds of immutable objects, named by the SHA-1 of their content: blobs (file bytes), trees (directories), commits (a tree, parents, metadata) and tags. In the script, a blob hashed by hand matched Git, and commits written by hand were read and verified by the real Git. Content addressing stores identical content once: 53 full snapshots with a 1 MB file took 1.02 MB. Branches and HEAD are references, small files with a commit ID, so they cost nothing. History is a hash chain: changing one old message gave every later commit a new ID. Old objects stay reachable through the reflog for weeks.

## Quiz

1. Name the four object types.
2. How is an object's ID computed?
3. Why are snapshots cheap?
4. What is detached HEAD?
5. Why does a rebase change commit IDs?

<details><summary>Quiz answers</summary>

1. Blob, tree, commit, tag.
2. SHA-1 (or SHA-256) of `<type> <size>\0<content>`.
3. Unchanged files and directories are the same objects, stored once; packs add delta compression.
4. HEAD points directly to a commit instead of a branch, so new commits belong to no branch.
5. A commit's ID covers its parent's ID. New parents mean new commits.

</details>

## Runnable code

- [code/objects.ts](code/objects.ts): Blobs, trees and commits written by hand and verified by the real Git, deduplicated snapshots, branches as 41-byte files, and a rewritten commit changing every later ID

---

← [Module index](../) · [Branching Strategies](../02-branching-strategies/) →
