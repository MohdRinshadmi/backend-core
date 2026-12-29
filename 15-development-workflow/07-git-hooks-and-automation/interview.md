# Git Hooks and Automation — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a Git hook?
2. What does a pre-commit hook typically do?
3. How do you skip hooks?

## Intermediate

4. Why must hooks check the index?
5. How do teams share hooks?
6. What should be in a hook, and what should be in CI?

## Advanced

7. Design the local and CI checks for a TypeScript backend.
8. How do you prevent secrets from reaching the repository?
9. What are server-side hooks, and when would you use them?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An executable Git runs at certain moments; a non-zero exit stops the operation.

**2.** Formats, lints and scans the staged files.

**3.** `--no-verify` (`-n`) for commit, `--no-verify` for push.

**4.** Git commits the index; the working tree may differ, so a hook reading files on disk checks the wrong content.

**5.** Commit them to the repository and set `core.hooksPath` automatically (husky via `prepare`, lefthook install).

**6.** Hooks: fast, staged-file checks for feedback. CI: everything that must hold, because hooks can be skipped.

**7.** Pre-commit: lint-staged (eslint --fix, prettier), gitleaks. commit-msg: commitlint. CI: format check, lint, tsc, tests, PR title, secret scan, dependency audit, all required by branch protection.

**8.** Secret managers instead of files, a pre-commit scanner, push protection on the server, CI scanning, and rotation if one leaks anyway.

**9.** Hooks that run on the Git server on push (pre-receive, update), enforced for everyone; used on self-hosted servers for policies like no force-push or signed commits.

</details>
