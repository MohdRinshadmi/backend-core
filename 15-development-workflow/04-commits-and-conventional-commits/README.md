# Topic 04 — Commits and Conventional Commits

> A commit is a message to a future developer, often yourself, who is trying to understand why the code is the way it is. Write each commit as one change, and say why. Give it a structure, and machines can also compute versions and changelogs from it.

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

**Labels on moving boxes.**

"Stuff" on a box tells you nothing when you unpack it a year later. "Kitchen: plates and glasses, fragile" tells you where it goes, what is inside and how to handle it. And if every box uses the same labelling scheme, a helper can sort them into rooms without opening any.

## Atomic commits

An **atomic** commit contains **one logical change**, complete, that builds and passes tests:

- A refactor and a feature are two commits. A formatting change and a bug fix are two commits.
- The commit includes its tests and documentation.
- Every commit builds, so `git bisect` can test it (Topic 03), and `git revert` undoes exactly one thing.

Tools that help: `git add -p` (stage parts of files), `git commit --fixup` and `git rebase -i --autosquash` (fold small fixes into the commit they belong to before the branch is shared), and `git stash` to set unrelated work aside. With squash merging (Topic 03) the pull request is the unit that must be atomic.

## A good message

```
fix(tax): use the shipping country for VAT

VAT was computed from the billing country. For customers who ship to
another EU country, we charged the wrong rate and the invoice did not
match what the warehouse declared.

Use the shipping address when it exists, and fall back to billing.

Fixes #418
```

- **Header** (subject): what the commit does, imperative ("use", "add", "fix", as in "this commit will…"), at most about 72 characters (50 is a common target), no period.
- **Blank line**, then a **body** explaining **why**: the problem, the reason for this approach, side effects. The diff already shows *what* changed.
- **Footers**: references (`Fixes #418`), co-authors (`Co-authored-by:`), breaking changes.

`git log --oneline`, GitHub, and email-based tools show only the header, so it must make sense on its own.

## Conventional Commits

[Conventional Commits](https://www.conventionalcommits.org/) is a small specification for the header and footers:

```
<type>[(scope)][!]: <description>

[body]

[footers]
```

| Type | Use for | Version bump |
|---|---|---|
| `feat` | A new feature for users | minor |
| `fix` | A bug fix | patch |
| `perf` | A performance improvement | patch (common configuration) |
| `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style` | Everything else | none |
| `!` after the type, or a `BREAKING CHANGE:` footer | An incompatible change | **major** |

Only `feat`, `fix` and breaking changes are defined by the specification; the other types come from the Angular convention and are widely used. Scopes (`cart`, `api`, `deps`) are up to the project.

From the script, a linter (like commitlint) on eight messages:

| Message | Result |
|---|---|
| `feat(cart): add saved carts` | ✓ |
| `fix: round totals to cents` + body + `Fixes #312` | ✓ |
| `feat(api)!: remove the v1 orders endpoint` + `BREAKING CHANGE:` | ✓ (breaking) |
| `Fixed stuff` | ✗ not `type(scope): subject` |
| `fix: Updated the thing.` | ✗ period, capital letter, not imperative |
| `feature(auth): support passkeys` | ✗ unknown type |
| `chore(deps): bump undici from 6.19.0 to 6.21.1 to pick up…` | ✗ header is 105 characters |
| `docs: explain retries` + body on the next line | ✗ no blank line before the body |

## Versions from commits

**Semantic versioning** (MAJOR.MINOR.PATCH, Topic 08): increment MAJOR for incompatible changes, MINOR for backwards-compatible features, PATCH for backwards-compatible fixes. With conventional commits, the next version follows from the commits since the last release. From the script:

| From | Commits | To |
|---|---|---|
| 1.4.2 | `docs: …`, `chore: …` | 1.4.2 (no release) |
| 1.4.2 | `fix: …`, `docs: …` | 1.4.3 |
| 1.4.2 | `fix: …`, `feat: …` | 1.5.0 |
| 1.4.2 | `feat: …`, `feat(api)!: …` | **2.0.0** |
| 1.4.2 | `refactor: …` with `BREAKING CHANGE:` footer | 2.0.0 |
| 0.7.3 | `feat!: …` | 0.8.0 (before 1.0.0, breaking changes bump the minor by common convention) |

The highest bump wins. This matters most for **libraries and APIs** that others depend on: the version number tells them whether upgrading is safe. For an internal service deployed continuously, versions matter less, and some teams use dates or build numbers instead.

## Changelogs from commits

From the script, a real repository with 8 commits since `v1.4.2`. The generated changelog leaves out docs, tests, CI and refactors, and lists breaking changes first:

```markdown
## 2.0.0

### ⚠ Breaking changes
- **api:** /v1/orders is gone; use /v2/orders, which paginates. (f85a9ff)

### Features
- **api:** remove the v1 orders endpoint (f85a9ff)
- **cart:** add saved carts (9f826dc)

### Bug fixes
- **tax:** use the shipping country for VAT (#418) (a827009)

### Performance
- **search:** cache category counts (1e67038)
```

Tools that do this: release-please (opens a release pull request with the version bump and changelog), semantic-release (releases on every merge), changesets (developers write a change file per PR instead, popular in monorepos), git-cliff.

A generated changelog is only as good as the messages. Write subjects for the people who read the changelog: "add saved carts", not "implement SavedCartRepository".

## Enforcing it

- A `commit-msg` hook runs commitlint locally (Topic 07), for fast feedback.
- **CI checks** the pull request title (with squash merging it becomes the commit message on main), or every commit (with rebase merging). Hooks can be skipped; CI cannot.
- Keep the type list short, and do not block people over style details a bot could fix.

## In production

- Commits (or squashed PRs) are atomic and build.
- Messages explain why, and reference issues.
- Conventional Commits where versions or changelogs are generated: libraries, SDKs, public APIs, and teams that want automated release notes.
- The PR title is checked in CI when squash merging.
- Breaking changes are marked explicitly, never discovered by users.

## Common mistakes

- "fix", "wip", "updates", "address review comments" on main.
- One commit with a refactor, a feature and formatting.
- Messages that repeat the diff ("change x to 5") instead of the reason.
- Breaking changes typed as `fix` or `chore`.
- Over-strict linting that annoys people into meaningless messages.
- Secrets or personal data in commit messages, which are as permanent as the code.

## Advantages and disadvantages

**Advantages**

- History is searchable and explains itself.
- Precise reverts and useful bisects.
- Automatic versions, changelogs and release notes.

**Disadvantages**

- Takes discipline and a little time per commit.
- The type taxonomy can lead to bikeshedding ("is this a fix or a refactor?").

## When to use it, and when not

**Use it when**

- Always: atomic commits and messages that explain why.
- Conventional Commits when tools consume the history (versions, changelogs) or the team wants a shared format.

**Avoid it when**

- Do not impose Conventional Commits on a personal experiment or throwaway prototype just for form.

## Interview questions

**What makes a good commit message?** A short imperative subject that describes the change and makes sense alone, a blank line, and a body that explains why the change was needed and why this approach, plus references to issues. The diff shows what changed; the message must say why.

**How do Conventional Commits relate to semantic versioning?** Each commit is typed: `fix` maps to a patch release, `feat` to a minor release, and a `!` or a `BREAKING CHANGE` footer to a major release. Tools read the commits since the last tag, take the highest bump, and compute the next version and changelog.

## Exercises

1. Rewrite "Fixed bug" as a conventional commit with a body, for a bug where discounts were applied twice.
2. Commits since 3.2.1: `perf: …`, `docs: …`, `fix: …`. What is the next version?

<details><summary>Answers</summary>

1. `fix(pricing): apply each discount once` / blank line / "The cart applied discounts on add and again at checkout, so codes were counted twice. Apply them only at checkout." / `Fixes #123`.
2. 3.2.2: the highest bump is a patch.
</details>

## Summary

Make each commit one complete change that builds, so bisect and revert work, and write messages that explain why. Conventional Commits adds a machine-readable header: `type(scope)!: description`, with `BREAKING CHANGE` footers. In the script, a linter accepted 3 of 8 messages and gave a reason for each rejection; the next version followed from the commit types (1.4.2 became 1.4.3, 1.5.0 or 2.0.0); and a changelog was generated from a real repository, leaving out docs, tests and CI. Enforce it in CI on the PR title or commits, with a local hook for speed.

## Quiz

1. What is an atomic commit?
2. What belongs in the body of a commit message?
3. Which commit types change the version, and how?
4. How do you mark a breaking change?
5. Where should the format be enforced?

<details><summary>Quiz answers</summary>

1. One logical change, complete with tests, that builds and passes on its own.
2. Why the change was made, why this approach, side effects, and references.
3. `fix` (and usually `perf`) → patch, `feat` → minor, breaking → major.
4. `!` after the type or scope, or a `BREAKING CHANGE:` footer.
5. In CI (PR title or commits), with an optional local `commit-msg` hook for speed.

</details>

## Runnable code

- [code/commits.ts](code/commits.ts): A Conventional Commits parser and linter, the next version from commit types, and a changelog generated from a real Git history

---

← [Merge, Rebase and Bisect](../03-merge-rebase-and-bisect/) · [Pull Requests and Code Review](../05-pull-requests-and-code-review/) →
