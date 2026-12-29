# Continuous Integration — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is continuous integration?
2. What should happen on every push?
3. Why should `main` always be green?

## Intermediate

4. How do you decide what to make faster in a pipeline?
5. How do you design a cache key for dependencies?
6. How do you split tests across runners?

## Advanced

7. How do you handle flaky tests?
8. How do you secure a CI pipeline?
9. What is a merge queue, and which problem does it solve?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Merging small changes into the main branch often, with an automatic build and test of every change.

**2.** Install, lint, type check, test, build, and on `main` produce an artifact. The result blocks or allows the merge.

**3.** So that anyone can branch from it, and it can be deployed at any time. A red `main` blocks everybody and hides new failures.

**4.** Find the critical path, the longest chain of dependent jobs, and shorten that. Work off the path saves nothing.

**5.** Everything that decides the content: OS, runtime version and the lock file hash. With restore keys as a fallback.

**6.** By recorded duration: longest first onto the emptiest runner, so all finish at about the same time.

**7.** Measure failures and retries per test, quarantine with an owner and a deadline, fix causes (time, order, shared state, network), and do not hide them with blanket retries.

**8.** Pin actions by SHA, least-privilege tokens, no secrets for forks, OIDC for cloud access, artifacts built only by the pipeline, and review of workflow changes.

**9.** It tests each pull request on top of `main` plus the PRs ahead of it before merging. Two PRs that are green alone but break together cannot both land.

</details>
