# Dependencies and Versioning — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is semantic versioning?
2. What do `^` and `~` mean?
3. What is a lockfile for?

## Intermediate

4. `npm install` or `npm ci` in CI, and why?
5. Why can a project end up with two copies of the same package?
6. What are peer dependencies?

## Advanced

7. How do you keep dependencies up to date in a large codebase?
8. A minor update broke production. What do you change in your process?
9. How should a library choose its dependency ranges?

---

## Answer sketches

<details><summary>Show</summary>

**1.** MAJOR.MINOR.PATCH: breaking, compatible features, compatible fixes.

**2.** `^`: same major (below 1.0.0, same minor); `~`: same minor.

**3.** Records the exact version and hash of every package in the tree, so installs are reproducible.

**4.** `npm ci`: installs exactly the lockfile and fails on mismatch; `npm install` can change versions.

**5.** Dependents require incompatible ranges (different majors), so one version cannot satisfy all.

**6.** A plugin's declaration that it uses the host application's copy of a package rather than its own.

**7.** Renovate or Dependabot, grouped minor/patch PRs with automerge on green CI, majors reviewed one at a time, a release-age delay, tracking libyears, removing unused dependencies.

**8.** Lockfile and `npm ci` everywhere, updates only through PRs with tests, a release-age delay, canary deploys, and a test that covers what broke.

**9.** Wide enough ranges (usually `^`) for users to dedupe, peer dependencies for host frameworks, test against the lowest and highest supported versions.

</details>
