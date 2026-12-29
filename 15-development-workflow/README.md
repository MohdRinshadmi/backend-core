# Module 15 — Development Workflow

How a team turns ideas into merged, released code without stepping on each other: what Git really stores, how long work should stay on a branch, how to integrate and debug history, how to write commits and pull requests that others can use, and how tools, hooks and bots take over everything that has a rule. In each step, the easy default works for one person and fails for a team: two-week branches collide, "fix stuff" commits make bisect useless, a 2,000-line pull request gets a blind approval, a hook reads the wrong file, and CI installs different versions than the laptop.

**Before you start:** Module 11, Topic 08 (continuous integration), Module 13, Topic 01 (testing strategy), Module 14, Topic 02 (feature flags), and Module 08, Topics 11 and 12 (secrets, dependency security). They are assumed here. You should be comfortable with everyday Git (clone, add, commit, push, pull).

**By the end you can:** explain commits, trees, blobs, branches and the reflog from the inside, choose a branching strategy and keep branches short, merge, rebase or squash on purpose and find a bad commit with `git bisect run`, write atomic commits and Conventional Commits that produce versions and changelogs, write and review small pull requests with correct CODEOWNERS, turn on strict types and type-aware lint rules with a baseline, install hooks that check the staged content while CI stays the gate, and manage dependency ranges, lockfiles and updates.

Topics 01 to 03 are about Git itself (internals, branches, history). Topics 04 and 05 are about working with people (commits, pull requests). Topics 06 to 08 are about automation (static analysis, hooks, dependencies). Do Topic 01 first; the others build on its model.

The Git scripts work on **real repositories** in a temporary directory: they write objects by hand and let Git verify them, build histories with `git fast-import`, run real merges, `git bisect run`, real hooks and force-pushes between clones. The static analysis script drives the real TypeScript compiler. The rest rebuild the rules in small: a conflict model, a merge queue, a commit linter, a CODEOWNERS matcher and a semver resolver.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Git Internals](01-git-internals/) | yes |
| 02 | [Branching Strategies](02-branching-strategies/) | yes |
| 03 | [Merge, Rebase and Bisect](03-merge-rebase-and-bisect/) | yes |
| 04 | [Commits and Conventional Commits](04-commits-and-conventional-commits/) | yes |
| 05 | [Pull Requests and Code Review](05-pull-requests-and-code-review/) | yes |
| 06 | [Linting and Static Analysis](06-linting-and-static-analysis/) | yes |
| 07 | [Git Hooks and Automation](07-git-hooks-and-automation/) | yes |
| 08 | [Dependencies and Versioning](08-dependencies-and-versioning/) | yes |

← [Course index](../README.md)
