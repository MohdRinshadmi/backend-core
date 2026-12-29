# Topic 08 — Dependencies and Versioning

> A version number is a promise about compatibility, a range is how much of that promise you trust, and a lockfile is what you actually got. Most "works on my machine" bugs about dependencies are the gap between those three.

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

**A recipe and a shopping receipt.**

The recipe says "a medium onion, any brand" (the range in `package.json`). Each time you shop you may get a different onion. The receipt (the lockfile) records exactly what you bought, so someone who wants the same dish buys exactly that again. And if you never update the recipe, one day the shop stops selling those ingredients, and you have to change everything at once.

## Scope

Module 08, Topic 12 covers dependency **security**: vulnerabilities, malicious packages, audits and the supply chain. This topic covers **versions**: what the numbers mean, what ranges allow, what lockfiles fix, how shared dependencies are resolved, and how to keep up to date without pain.

## Semantic versioning

`MAJOR.MINOR.PATCH`, as defined by semver.org (and produced from commits in Topic 04):

| Change | Bump | Promise |
|---|---|---|
| Incompatible API change | MAJOR | Upgrading may break you |
| New, backwards-compatible feature | MINOR | Safe to upgrade |
| Backwards-compatible bug fix | PATCH | Safe to upgrade |
| Before 1.0.0 | anything | No stability promise; by convention, MINOR is treated as breaking |
| Pre-release `2.0.0-rc.1` | | Comes before `2.0.0`; not picked by normal ranges |

It is a promise made by people. Libraries sometimes break things in a minor release by accident, and what counts as "breaking" (a new error, a changed default, a dropped Node version) is not always obvious. This is why lockfiles exist.

## Ranges

From the script, a semver range matcher with npm's rules:

| Version | Range | Matches |
|---|---|---|
| 1.4.9 | `^1.2.3` | yes: same major, at least 1.2.3 |
| 2.0.0 | `^1.2.3` | no |
| 1.2.9 / 1.3.0 | `~1.2.3` | yes / no: same minor |
| 0.3.9 / 0.4.0 | `^0.3.1` | yes / **no**: below 1.0.0, the caret locks the minor |
| 0.0.4 | `^0.0.3` | **no**: below 0.1.0, it locks the patch |
| 2.0.0-beta.2 | `^1.2.3` | no: pre-releases are never picked by accident |
| 2.0.0-rc.1 | `^2.0.0-beta.1` | yes: the range names a pre-release of 2.0.0 |
| 2.0.1-rc.1 | `^2.0.0-beta.1` | no: pre-releases only of the same major.minor.patch |
| 3.1.0 | `^1.0.0 \|\| ^3.0.0` | yes |

| Range | Means | Use |
|---|---|---|
| `^1.2.3` | `>=1.2.3 <2.0.0` | npm's default for dependencies |
| `~1.2.3` | `>=1.2.3 <1.3.0` | Patch updates only |
| `1.2.3` | exactly | Applications that want every change reviewed |
| `*`, `>=1.0.0` | anything | Almost never |

For an **application**, the lockfile decides what you run, so ranges matter mostly for update tooling. For a **library**, ranges are what your users get: keep them wide enough that users can dedupe (below), and test against the lowest and highest versions you claim.

## Lockfiles

`package-lock.json` (or `pnpm-lock.yaml`, `yarn.lock`) records the exact version, download URL and integrity hash of **every** package in the tree, including transitive ones.

From the script, the same `package.json` (`fastparse: ^4.17.20`, `tinyqueue: ^0.3.1`) installed without a lockfile on three days:

| Installed on | Got |
|---|---|
| 2026-02-01 (developer laptop) | fastparse@4.17.20, tinyqueue@0.3.1 |
| 2026-07-01 (CI) | **fastparse@4.18.0**, tinyqueue@0.3.2 |
| 2026-09-01 (production build) | fastparse@4.18.0, tinyqueue@0.3.2 |
| Any day, with the lockfile (`npm ci`) | fastparse@4.17.20, tinyqueue@0.3.1 |

The laptop and CI ran different code from the same commit. With the lockfile, every install is the same until someone deliberately updates.

Rules:

- **Commit the lockfile** for applications and services. (Libraries commit it too, for their own development; users ignore it.)
- In CI and Docker builds use **`npm ci`** (or `pnpm install --frozen-lockfile`): it installs exactly the lockfile and fails if it does not match `package.json`. `npm install` may rewrite it.
- Review lockfile changes in pull requests: an unexpected new package in a lockfile diff is a supply-chain warning sign (Module 08, Topic 12).
- One package manager per repository, pinned (`"packageManager": "pnpm@9.x"` with Corepack), and one lockfile.

## Shared dependencies: dedupe or nest

When several packages depend on the same library, the resolver tries to install **one** version that satisfies every range. From the script, three dependencies use `colorlib`:

```
ranges ^2.1.0, ^2.4.0, ^2.0.0 -> one copy:
   node_modules/colorlib@2.9.0  (used by logger, cli-table, chartkit)

ranges ^2.1.0, ^3.0.0, ^2.0.0 -> two copies (two majors cannot be shared):
   node_modules/colorlib@2.9.0  (used by logger, chartkit)
   node_modules/cli-table/node_modules/colorlib@3.2.0
```

Two copies cost disk and memory, and cause subtle bugs: `instanceof` fails across copies, two copies of a library with global state (a logger, a React context, a database driver's pool) do not see each other, and TypeScript types from two versions may not match. `npm ls colorlib` shows why each copy exists; `npm dedupe` tries again; `overrides` (npm) or `resolutions` (yarn, pnpm) force a version when you must. **Peer dependencies** let a plugin say "use the host's copy", which is why frameworks' plugins declare them.

## Keeping up: small and often

Every dependency release you skip makes the eventual upgrade bigger. A simple measure is **libyears**: for each dependency, the time between the release you use and the latest release. From the script:

| Dependency | Used | Latest | Behind |
|---|---|---|---|
| fastparse | 4.17.21 | 5.0.0 | 0.4 years (breaking upgrade waiting) |
| web-framework | 4.18.2 | 5.1.0 | 1.5 years (breaking upgrade waiting) |
| orm-kit | 0.29.1 | 0.36.0 | 3.8 years (breaking upgrade waiting) |
| tinyqueue | 0.4.0 | 0.4.0 | 0 |
| **Total** | | | **5.7 libyears**, and three migrations at once |

Staying close to current is cheaper: each upgrade is small, release notes are fresh, security fixes apply cleanly (old majors stop getting them), and one migration at a time is manageable.

How teams do it:

- **Renovate** or **Dependabot** open pull requests for updates. Group minor and patch updates (one PR per week), keep majors separate, and let CI (tests, types) decide.
- **Automerge** patch and minor updates of well-tested, low-risk packages when CI passes; review the rest.
- A short delay before adopting brand-new releases (Renovate's `minimumReleaseAge`) lets the community find broken or malicious releases first.
- Read the changelog for majors; use codemods when libraries provide them.
- Keep the **Node.js version** current too (an LTS line), pinned in `.nvmrc` and `engines`, and update it like any dependency.
- Remove what you do not use (`knip`, `depcheck`): every dependency is code you maintain and trust.

## Choosing a dependency

Before adding one: is it maintained (recent releases, issues answered)? How many dependencies does it bring? Is it widely used? Is the license compatible? Could twenty lines of your own code do the job? A dependency is a long-term relationship.

## In production

- Lockfile committed; `npm ci` in CI and Docker; one pinned package manager.
- Renovate or Dependabot with grouped minor/patch PRs, automerge where safe, majors reviewed.
- Node.js and dependencies stay within a known distance of current; libyears or similar is tracked.
- Duplicate copies of stateful libraries are found and resolved.
- Libraries declare honest ranges and peer dependencies, and test against both ends.

## Common mistakes

- No lockfile, or `npm install` in CI.
- `*` or `latest` as ranges.
- Treating `^0.x` as if it allowed minor updates (it does not).
- Ignoring update PRs until there are 60 of them.
- Two copies of a stateful library, found only through a strange bug.
- Upgrading five majors in one pull request.
- Adding a dependency for a trivial function.

## Advantages and disadvantages

**Advantages** (ranges + lockfiles + regular updates)

- Reproducible installs everywhere.
- Small, frequent upgrades with security fixes applied quickly.

**Disadvantages**

- A steady stream of update PRs to review and merge.
- Tooling and CI must be good enough to trust automerge.

## When to use it, and when not

**Use it when**

- Always for applications: lockfile, `npm ci`, automated updates.

**Avoid it when**

- Do not pin libraries' own dependency ranges to exact versions: it forces duplicates on every user.

## Interview questions

**What is the difference between `^1.2.3` and `~1.2.3`?** `^1.2.3` allows any version from 1.2.3 below 2.0.0 (new minors and patches); `~1.2.3` allows only patches, below 1.3.0. Below 1.0.0, the caret is stricter: `^0.3.1` allows only 0.3.x.

**Why commit a lockfile, and why use `npm ci`?** The lockfile records the exact version and hash of every package in the tree, so every install gets the same code. `npm ci` installs exactly what the lockfile says and fails if it does not match `package.json`, while `npm install` may resolve newer versions and rewrite it.

## Exercises

1. Does `0.5.2` satisfy `^0.4.0`? Does `1.0.0-rc.1` satisfy `^0.9.0`?
2. Two packages need `uuid@^8` and `uuid@^9`. How many copies are installed?

<details><summary>Answers</summary>

1. No: below 1.0.0 the caret locks the minor (0.4.x only). No: pre-releases are not picked unless the range names one, and 1.0.0 is outside `^0.9.0` anyway.
2. Two: one major at the top level, the other nested inside the package that needs it.
</details>

## Summary

Semantic versions promise compatibility: major breaks, minor adds, patch fixes, and anything goes before 1.0.0. Ranges say how much of that promise you accept; the script's matcher showed `^` and `~`, the strict caret below 1.0.0, and pre-releases that are never picked by accident. Without a lockfile, the same `package.json` gave fastparse 4.17.20 on a laptop and 4.18.0 in CI; with it and `npm ci`, every install matches. Resolvers share one copy when ranges overlap and nest copies when majors differ. Stay current in small steps with Renovate or Dependabot: 5.7 libyears behind meant three migrations at once.

## Quiz

1. What does each part of MAJOR.MINOR.PATCH promise?
2. What does `^0.3.1` allow?
3. What does a lockfile record?
4. Why can two copies of the same library cause bugs?
5. What is a libyear?

<details><summary>Quiz answers</summary>

1. MAJOR: may break you. MINOR: new features, compatible. PATCH: fixes, compatible.
2. 0.3.1 up to, but not including, 0.4.0.
3. The exact version, source and integrity hash of every package in the dependency tree.
4. Separate state and separate classes: `instanceof` fails, singletons and pools are duplicated, types may not match.
5. The time between the release of the version you use and the latest release, summed over dependencies.

</details>

## Runnable code

- [code/versions.ts](code/versions.ts): A semver range matcher with npm's rules, the same `package.json` installed on three days with and without a lockfile, shared dependencies deduped or nested, and libyears for a dependency list

---

← [Git Hooks and Automation](../07-git-hooks-and-automation/) · [Module index](../) →
