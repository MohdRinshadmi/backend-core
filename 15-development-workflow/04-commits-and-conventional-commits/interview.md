# Commits and Conventional Commits — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What makes a commit atomic?
2. What makes a good commit message?
3. What is Conventional Commits?

## Intermediate

4. How are versions computed from conventional commits?
5. How do you mark a breaking change?
6. How do you clean up messy commits before opening a PR?

## Advanced

7. How would you introduce Conventional Commits to an existing team?
8. Generated changelogs or hand-written release notes?
9. How do commit practices interact with the merge strategy?

---

## Answer sketches

<details><summary>Show</summary>

**1.** One logical change, complete with tests, that builds and passes on its own.

**2.** Imperative, self-contained subject; blank line; a body explaining why; references.

**3.** A specification for commit headers (`type(scope)!: description`) and footers that tools can parse.

**4.** Read commits since the last tag; breaking → major, feat → minor, fix → patch; the highest wins.

**5.** `!` after the type or scope, or a `BREAKING CHANGE:` footer describing the migration.

**6.** `git rebase -i` to squash, reorder and reword; `--fixup` and `--autosquash`; `git add -p` to split.

**7.** Agree on a short type list, add a PR title check in CI, a local hook as an option, a template, and release tooling that shows the benefit.

**8.** Generated as a base, edited by a person for user-facing releases: tooling ensures completeness, people add context.

**9.** With squash merges the PR title is the commit on main and must follow the format; with rebase merges every commit must be atomic and well written.

</details>
