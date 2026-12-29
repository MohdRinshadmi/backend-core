# Topic 07 — Git Hooks and Automation

> Hooks give feedback in seconds, before a mistake leaves your machine. But they are optional by design: anyone can skip them, and a fresh clone does not have them. Use them for speed, and put the real gate in CI.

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

**A checklist taped to your own front door, and airport security.**

The note on your door ("keys? wallet? passport?") catches most mistakes before you leave, and costs nothing. But you can walk past it, and a guest staying at your house does not have one. Airport security checks everyone, every time, whatever they remembered at home. You want both: the note for speed, security for certainty.

## What hooks are

Git runs executable files in `.git/hooks/` at certain moments. If a hook exits non-zero, Git stops the operation.

| Hook | Runs | Typical use |
|---|---|---|
| `pre-commit` | Before a commit is created | Format, lint and scan the staged files |
| `commit-msg` | After the message is written | Check the message format (Topic 04) |
| `prepare-commit-msg` | Before the editor opens | Insert a ticket number from the branch name |
| `pre-push` | Before pushing | Run fast tests, block pushes to main |
| `post-checkout`, `post-merge` | After switching or pulling | Reinstall dependencies when the lockfile changed |
| `pre-receive`, `update` | **On the server** | Enforce rules for everyone (self-hosted Git servers) |

A hook can be any executable: a shell script, or a shell script that runs Node.

## Check what is staged, not what is on disk

A commit records the **index** (Topic 01), not the working tree. A hook that reads files from disk checks the wrong thing. From the script, a real repository: a file with an AWS-style key is staged, then the key is removed in the editor, but the fix is not staged:

| Hook | Result |
|---|---|
| Reads the working tree (`readFileSync(file)`) | Commit **accepted**, and the committed content **contains the key** |
| Reads the staged blob (`git show :file`) | Commit rejected: `config.ts: looks like an AWS access key` |

```js
// pre-commit.mjs
const files = git("diff", "--cached", "--name-only", "--diff-filter=ACM").split("\n").filter(Boolean);
for (const f of files) {
  const staged = git("show", `:${f}`);        // ":path" is the index version: what will be committed
  if (/AKIA[0-9A-Z]{16}/.test(staged)) fail(`${f}: looks like an AWS access key`);
}
```

The opposite case matters too: a formatter in a hook that formats the working tree and re-adds whole files can sweep unstaged changes into the commit. **lint-staged** handles both: it runs tools only on staged files, hides unstaged changes while doing so, and restores them afterwards.

## Message hooks

From the script, a `commit-msg` hook running the Conventional Commits check:

```
"fixed stuff"  -> rejected (commit-msg: use 'type(scope): subject', got: fixed stuff)
"feat: add a"  -> accepted
```

In practice, commitlint does this. With squash merging, also check the pull request title in CI.

## Hooks are not cloned

`.git/hooks` is not part of the repository. A fresh clone has only the inactive `.sample` files. From the script, a repository keeps its hooks in a committed `.githooks/` directory:

| In a fresh clone | Commit with a key |
|---|---|
| Before `core.hooksPath` is set | **accepted**: no hooks run |
| After `git config core.hooksPath .githooks` | rejected |

The usual way to install hooks for everyone: commit them to the repository and set `core.hooksPath` automatically when dependencies are installed. That is what **husky** does through the `prepare` script in `package.json`. Alternatives: lefthook (one config file, runs in parallel, any language), pre-commit (the Python-based framework with many ready-made hooks), simple-git-hooks.

```json
{
  "scripts": { "prepare": "husky" },
  "lint-staged": {
    "*.{ts,js}": ["eslint --fix", "prettier --write"],
    "*.{json,md,yml}": "prettier --write"
  }
}
```

```sh
# .husky/pre-commit
npx lint-staged
```

## --no-verify, and the real gate

`git commit --no-verify` (or `-n`) skips `pre-commit` and `commit-msg`. `git push --no-verify` skips `pre-push`. That is intentional: hooks are a convenience for the developer, who must be able to commit work in progress, fix a broken hook, or commit during an incident.

From the script: the same commit with `--no-verify` is accepted. A CI job that scans the commits being pushed (`origin/main..HEAD`) finds the key and fails the build.

So every rule that **must** hold is enforced where nobody can skip it:

| Rule | Fast feedback (optional) | Gate (required) |
|---|---|---|
| Formatting, lint | pre-commit with lint-staged | CI: `prettier --check`, `eslint` |
| Types | editor | CI: `tsc --noEmit` |
| Commit format | commit-msg | CI: commitlint on PR title or commits |
| Secrets | pre-commit scanner (gitleaks) | CI scan + **push protection** on the server (GitHub secret scanning) |
| Tests | pre-push (fast subset) | CI: full suite (Module 11, Topic 08) |
| No direct pushes to main | pre-push | **branch protection** on the server |

If a secret was committed, even only locally and then removed, treat it as leaked if it was ever pushed: **rotate it** (Module 08, Topic 11). Removing it from history does not remove it from clones, forks or caches.

## Keep hooks fast

A slow hook gets skipped. Rules of thumb:

- `pre-commit` under a few seconds: only staged files, only fast tools (formatter, lint with cache, secret scan). No full test suite.
- `pre-push` under half a minute, or nothing: CI runs the rest.
- Print a clear message on failure: what is wrong, and how to fix it.
- Never make hooks change things silently without telling the developer.

## Other automation

The same idea, beyond hooks:

- **Editor settings in the repository**: `.editorconfig`, format on save, recommended extensions.
- **Bots on pull requests**: dependency updates (Topic 08), PR size and checklists (Topic 05), auto-labelling.
- **Scripts with one name**: `npm run check` runs exactly what CI runs, so "works on my machine" means the same thing.
- **Dev containers** or a setup script so a new clone is ready in one command.

## In production

- Hooks live in the repository and are installed automatically (husky, lefthook).
- `pre-commit` runs lint-staged on staged content, in seconds.
- Every rule a hook checks is also checked in CI or on the server.
- Server-side push protection for secrets; branch protection for main.
- `npm run check` reproduces CI locally.

## Common mistakes

- Hooks that read the working tree instead of the index.
- Formatters in hooks that stage unrelated changes.
- Assuming hooks protect the repository, with no CI equivalent.
- Hooks that run the whole test suite on every commit, so everybody uses `--no-verify`.
- Hooks that only exist in one person's `.git/hooks`.
- Removing a pushed secret from history and not rotating it.

## Advantages and disadvantages

**Advantages**

- Feedback in seconds, before CI and before review.
- Fewer "fix lint" commits and broken builds.

**Disadvantages**

- Can be skipped and are not installed by default.
- Slow or flaky hooks frustrate people.
- Differences between platforms (shells, paths) need care.

## When to use it, and when not

**Use it when**

- Fast, deterministic checks on staged files: formatting, lint, secret scanning, commit messages.

**Avoid it when**

- Long or flaky work (full tests, builds, network calls): run it in CI.
- As the only enforcement of anything important.

## Interview questions

**Why should a pre-commit hook check staged content rather than files on disk?** Git commits the index, not the working tree. If the staged version contains a problem that was fixed on disk but not re-staged, a hook reading files from disk passes and the problem is committed. Read `git show :path` or use lint-staged.

**Are Git hooks enough to enforce code standards?** No. Hooks are not cloned, must be installed, and can be skipped with `--no-verify`. They give fast feedback; enforcement belongs in CI, branch protection and server-side checks.

## Exercises

1. A teammate says the pre-commit hook never runs for them. Name two reasons.
2. Why should a pre-commit hook not run the full test suite?

<details><summary>Answers</summary>

1. Hooks were never installed in their clone (no `core.hooksPath`, `npm install` not run, or husky's `prepare` script skipped), the hook file is not executable, or they commit with `--no-verify` (some GUI tools do).
2. It makes every commit slow, so people skip the hook; and it duplicates CI, which runs the suite anyway.
</details>

## Summary

Git hooks run at commit, push and other moments, and stop the operation when they fail. A pre-commit hook must check the staged blob: in the script, a hook reading the working tree let an AWS-style key into a commit, the staged version caught it. A commit-msg hook rejected "fixed stuff". Hooks are not cloned: a fresh clone committed the key until `core.hooksPath` pointed at the versioned hooks, which is what husky automates. `--no-verify` skips them, so every rule must also be enforced in CI or on the server: the CI scan found the key that the skipped hook would have caught. Keep hooks fast and limited to staged files.

## Quiz

1. Name four Git hooks and when they run.
2. What does `git show :file` print?
3. How do teams share hooks?
4. What does `--no-verify` do?
5. Where must important rules be enforced?

<details><summary>Quiz answers</summary>

1. pre-commit (before commit), commit-msg (after the message), pre-push (before push), post-merge or post-checkout (after pull or checkout); pre-receive on the server.
2. The staged (index) version of the file.
3. Commit them to the repository and set `core.hooksPath` on install (husky, lefthook).
4. Skips the pre-commit and commit-msg hooks (or pre-push for `git push`).
5. In CI, branch protection, and server-side checks such as push protection.

</details>

## Runnable code

- [code/hooks.ts](code/hooks.ts): A pre-commit hook reading the working tree against the staged blob, a commit-msg hook, hooks missing in a fresh clone until `core.hooksPath` is set, and `--no-verify` caught by a CI scan

---

← [Linting and Static Analysis](../06-linting-and-static-analysis/) · [Dependencies and Versioning](../08-dependencies-and-versioning/) →
