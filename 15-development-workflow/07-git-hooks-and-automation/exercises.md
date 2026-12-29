# Git Hooks and Automation — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/hooks.ts`. Explain exactly why the working-tree hook let the key through.
2. Why did the commit in the fresh clone succeed before `core.hooksPath` was set?
3. In part 4, why does the CI scan look at `origin/main..HEAD` and not the current files?

## B. Build

4. Add a check to the staged hook that rejects files larger than 1 MB (use `git cat-file -s :file`).
5. Write a `prepare-commit-msg` hook that adds `Refs: ABC-123` when the branch is named `feature/ABC-123-...`.
6. Write a `post-merge` hook that prints "run npm install" when `package-lock.json` changed in the merge.
7. Make the CI scan also catch keys that were added and then removed again within the pushed commits.

## C. Reason

8. Your pre-commit hook takes 90 seconds. What do you move where?
9. A developer committed a production key, removed it in the next commit, and pushed both. What do you do?
10. Should a team allow `--no-verify`?
