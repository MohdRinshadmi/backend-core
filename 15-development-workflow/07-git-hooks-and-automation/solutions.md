# Git Hooks and Automation — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The index held the version with the key; the working tree held the fixed version. The hook read the working tree, saw no key and passed. Git then committed the index.

**2.** Git only runs hooks from `.git/hooks` (or `core.hooksPath`). The clone's `.git/hooks` had only samples, and `.githooks/` is ignored until configured.

**3.** Secrets in any pushed commit are exposed, even if a later commit removed them. Current files would not show a key that was added and removed.

## B. Build

**4.** For each staged file, `git cat-file -s :file` gives the staged size in bytes; reject above 1,048,576 with a hint to use Git LFS.

**5.** Read the branch with `git rev-parse --abbrev-ref HEAD`, match `/([A-Z]+-\d+)/`, and append the footer to the message file (argument 1) if not already present.

**6.** `git diff --name-only ORIG_HEAD HEAD | grep package-lock.json && echo "dependencies changed: run npm install"`.

**7.** It already does: it scans each commit's added lines in the range. A key added in one commit and removed in the next is found in the first.

**8.** Keep formatting and lint on staged files (seconds) in pre-commit; move type checking and tests to pre-push (a fast subset) or to CI only.

**9.** Rotate the key immediately (it is in the pushed history), check logs for use, then optionally rewrite history. Add push protection and a CI scan so it cannot happen silently again.

**10.** Yes, because hooks are a convenience and sometimes broken or in the way. Make CI enforce the rules, so skipping a hook only delays the feedback.
