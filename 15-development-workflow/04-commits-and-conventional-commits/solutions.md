# Commits and Conventional Commits — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** It is a `feat` and breaking: it is listed under breaking changes with the migration note from the footer, and under features with its subject. Many tools do the same; some list it only once.

**2.** Before 1.0.0 the public API is not considered stable. A common convention (used by release-please and others with a setting) bumps the minor version for breaking changes until you decide to release 1.0.0.

**3.** They do not change what users get. A changelog is for users of the software, not a copy of `git log`.

## B. Build

**4.** After parsing, `if (p.scope && !SCOPES.includes(p.scope)) problems.push(...)`.

**5.** Parse `This reverts commit <sha>.` in the body, find that commit in the range, and drop both from the changelog.

**6.** Append `([sha](https://github.com/org/repo/commit/sha))`, and replace `#123` with `[#123](https://github.com/org/repo/issues/123)`.

**7.** If the current version has `-rc.N`, increment N; otherwise compute the next version and append `-rc.1`. A final release drops the suffix.

## C. Reason

**8.** On the pull request title in CI, because the title becomes the commit message on main. Individual commits on the branch can stay informal.

**9.** The version bump is none or patch, so clients upgrade automatically and break. Breaking changes must be marked, and APIs evolved compatibly (Module 03, Topic 04).

**10.** Versions matter less, but readable history, filters for what changed (`feat` vs `chore`) and a shared format still help. Many teams keep the format and skip the release tooling.
