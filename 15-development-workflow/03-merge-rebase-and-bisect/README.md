# Topic 03 — Merge, Rebase and Bisect

> Merge, rebase and squash all bring the same code into main. They differ in the history they leave behind, and history is a tool: it is how you find which change broke something, and why it was made.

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

**A lab notebook.**

A good lab notebook records each experiment on its own page, in order, with what was changed and why. When a result goes wrong, the scientist can go back page by page and find where. If every page says "various changes", or if pages were torn out and rewritten after colleagues had copied them, the notebook stops being useful.

## Three ways to integrate a branch

From the script, a real repository: main gained 2 commits after `feature` branched off, and `feature` has 3 commits.

**Merge** (`git merge --no-ff feature`) adds a merge commit with two parents:

```
*   0bae50f Merge branch 'feature'
|\
| * 97b9083 test: cover c
| * c65e340 feat: use b in c
| * 34a1d80 feat: add b
* | fe641b2 chore: bump deps
* | eca4d07 fix: typo in a
|/
* 31d444e base
```

**Rebase** (`git rebase main` on the branch, then fast-forward) replays the 3 commits on top of main, as **new** commits:

```
* 89d97e4 test: cover c
* a8b79f4 feat: use b in c
* bcfc2b4 feat: add b
* fe641b2 chore: bump deps
* eca4d07 fix: typo in a
* 31d444e base
```

**Squash** (`git merge --squash`, or "Squash and merge" on GitHub) turns the branch into one new commit:

```
* 7605117 feat: add b and use it in c (#42)
* fe641b2 chore: bump deps
* eca4d07 fix: typo in a
* 31d444e base
```

| | Merge | Rebase | Squash |
|---|---|---|---|
| Commits on main | 7 | 6 | 4 |
| Linear history | no | yes | yes |
| Branch's commit IDs kept | **yes** | no (new IDs) | no (one new commit) |
| Individual commits kept | yes | yes | no |
| Records when the branch was integrated | yes (merge commit) | no | yes (one commit per PR) |

Rebasing creates new commits because each commit's ID covers its parent (Topic 01). The old commits still exist, reachable from the reflog.

## Which to use

- **Squash and merge** is the most common default for pull requests in teams: one commit per pull request on main, with the PR number, easy to revert as a unit. Works best when pull requests are small (Topic 05). Downside: the individual commits of a large PR are lost.
- **Rebase and merge** keeps each commit and a linear history. Requires that each commit is meaningful and builds (Topic 04).
- **Merge commits** keep the exact history, including when branches came together. Useful for long-lived branches (release branches) and when the branch's commits are already shared with others.

Most teams pick one for main and enforce it in the repository settings. Whatever you choose, **rebase your own unshared branch** onto main to update it and tidy your commits (`git rebase -i`), and do not rewrite branches others are using.

## Bisect: history as a debugging tool

`git bisect` finds the commit that introduced a bug by binary search. You mark a good and a bad commit; Git checks out the middle; you (or a script) say good or bad; repeat. With `git bisect run <command>`, it is automatic: exit 0 means good, 1 to 127 means bad, **125 means "cannot test this commit, skip it"**.

```bash
git bisect start HEAD v2.3.0          # bad, then good
git bisect run npm test -- pricing    # or any script that exits 0 / non-zero
git bisect reset
```

From the script, 128 commits, one of which breaks the price of the "gold" plan:

| History | Test runs | Result |
|---|---|---|
| Small commits that all build | **7** | `change 77 (adjust gold discount)`: the exact change |
| Squashed into 8 sprint commits | 3 | `sprint 4: changes 64..79`: the bug is one of 16 changes inside |
| 40% "wip" commits that do not build | 11 | **Could be any of 5 commits**, none of which builds |

Binary search needs about log₂(128) = 7 steps. It only works well when:

- Each commit **builds and passes tests** (or the script can at least test it). Commits that cannot be tested must be skipped, and if the bug is among them, bisect cannot tell you which one.
- Each commit is **one logical change**, so the guilty commit explains the bug. A squashed sprint commit says "somewhere in these 16 changes".

That is a practical argument for small, atomic commits (Topic 04) and small pull requests (Topic 05). With squash merging, small PRs keep each squashed commit small enough to bisect usefully.

## Rewriting shared history

From the script: Alice pushes two commits to `feature`. Bob builds on them. Alice then squashes her two commits into one and force-pushes. Bob pulls:

```
Merge origin/feature into feature
alice 1+2 (squashed)
bob builds on alice's work
alice 2
alice 1
base
```

Bob now has **both** the old and the new version of Alice's work: the same changes twice, under different IDs. Then Bob pushes his merge. Alice, unaware, rewrites again and pushes with `--force-with-lease`:

```
git push --force-with-lease  ->  REFUSED, because origin/feature moved since she last fetched
```

Rules:

- **Do not rewrite commits that others have based work on.** Rebasing your own branch before anyone else uses it is fine.
- If you must force-push (for example, your own PR branch after a rebase), use **`--force-with-lease`**, never `--force`. It refuses if the remote branch has moved since you last fetched, so you cannot silently delete someone else's commits. (Add `--force-if-includes` for extra safety with background fetches.)
- Protect main and release branches against force-pushes (Topic 02).

## Resolving conflicts well

- Update your branch often, so conflicts are small (Topic 02).
- Understand both sides before choosing: `git log --merge -p` shows the commits that touched the conflicting lines on each side.
- Enable `git config --global merge.conflictStyle zdiff3`: conflict markers also show the original text, which makes it clear what each side changed.
- `git config --global rerere.enabled true` remembers how you resolved a conflict and reapplies it when the same conflict appears again (useful when rebasing repeatedly).
- After resolving, **build and run the tests**: a textually clean resolution can still be wrong.

## Other history tools

| Tool | Use |
|---|---|
| `git log -S "text"` | Commits that added or removed a string ("pickaxe") |
| `git log -L 10,20:file.ts` | History of a line range |
| `git blame -w -C` | Who last changed each line, ignoring whitespace and following moves |
| `git revert <sha>` | A new commit that undoes one, safe on shared branches |
| `git cherry-pick -x <sha>` | Copy a commit to another branch, noting the origin |
| `.git-blame-ignore-revs` | Hide mass-formatting commits from blame |

## In production

- One integration method for main, enforced by repository settings (often squash and merge).
- Feature branches are rebased onto main by their owner; shared branches are never rewritten.
- Force-pushes only with `--force-with-lease`, and never to protected branches.
- Commits on main build and pass tests, so bisect works. Bugs that slip through are bisected, not guessed.
- Reverts, not resets, on shared branches.

## Common mistakes

- Rebasing a branch that teammates have pulled.
- `git push --force` overwriting someone else's commits.
- "wip", "fix", "fix again" commits merged unsquashed, so bisect lands on untestable commits.
- Huge squashed PRs that bisect cannot see into.
- Resolving conflicts without running the tests.
- `git reset --hard` on main to undo a shared commit, instead of `git revert`.

## Advantages and disadvantages

**Merge**: keeps true history and IDs, safe for shared branches; history is harder to read.

**Rebase**: linear, readable history with individual commits; rewrites IDs, needs care, and each commit must build.

**Squash**: clean main with one commit per PR, easy reverts; loses individual commits, weak bisect for large PRs.

## When to use it, and when not

**Use squash or rebase for main when**

- Pull requests are small and you want a linear, readable history.

**Use merge commits when**

- Integrating long-lived or shared branches (release branches, other teams' work) where rewriting would cause duplicates.

## Interview questions

**What is the difference between merge and rebase?** Merge combines two branches with a new commit that has both as parents, keeping all existing commits and IDs. Rebase replays a branch's commits on top of another base, creating new commits with new IDs and a linear history. Rebase only unshared work.

**How does `git bisect` work, and what makes it effective?** It binary-searches the commits between a known good and a known bad commit, testing the middle each time, so it needs about log₂(n) tests. It works best when every commit builds and is one logical change; untestable commits must be skipped and can leave the result ambiguous.

## Exercises

1. Why does `git rebase` change the IDs of the rebased commits?
2. How many test runs does bisect need for 1,000 commits, roughly?

<details><summary>Answers</summary>

1. Each commit's content includes its parent's ID. On a new base the parents are different, so the commits are new objects with new IDs.
2. About log₂(1000) ≈ 10.
</details>

## Summary

Merge, rebase and squash integrate the same code and leave different histories: in the script, 7 commits with a merge, 6 linear rebased commits with new IDs, or 4 with one squashed commit. Pick one for main and enforce it. History pays off when debugging: `git bisect run` found the exact bad commit among 128 in 7 runs when commits were small and all built, could only point at a 16-change sprint commit when history was squashed coarsely, and ended with 5 candidates when 40% of commits did not build. Do not rewrite shared history: Bob ended up with Alice's work twice after her force-push, and `--force-with-lease` refused to overwrite his commits.

## Quiz

1. Which integration method keeps the branch's commit IDs?
2. What does exit code 125 mean to `git bisect run`?
3. Why do untestable commits hurt bisect?
4. What does `--force-with-lease` protect against?
5. How do you undo a commit on a shared branch?

<details><summary>Quiz answers</summary>

1. Merge.
2. Skip this commit: it cannot be tested.
3. If the bug is in or next to skipped commits, bisect can only give a list of candidates.
4. Overwriting commits pushed by someone else since your last fetch.
5. `git revert`, which adds a new commit that undoes it.

</details>

## Runnable code

- [code/history.ts](code/history.ts): One branch integrated by merge, rebase and squash on real repositories, `git bisect run` on clean, squashed and messy histories, and a force-push to a shared branch with and without `--force-with-lease`

---

← [Branching Strategies](../02-branching-strategies/) · [Commits and Conventional Commits](../04-commits-and-conventional-commits/) →
