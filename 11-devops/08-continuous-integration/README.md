# Topic 08 — Continuous Integration

> Every change is built and tested by a machine within minutes, so that `main` always works. Slow or unreliable CI is worse than it looks: people stop trusting it, and then they stop waiting for it.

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
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**Quality control on a production line.**

Every part is checked right after it is made, not at the end of the month, when nobody remembers which machine made the bad batch (**integrate often**). Several inspectors work in parallel, and the line moves as fast as the slowest station (**critical path**).

Inspectors keep the measuring tools on the bench instead of fetching them from the store room each time (**cache**). The work is shared so that nobody stands idle while another has a queue (**sharding**).

And an alarm that goes off for no reason twice a day is soon ignored. Then it is ignored on the day it is right (**flaky tests**).

## The problem

Five developers work on branches for two weeks each. On merge day, nothing fits together, and the next three days go to finding out whose change broke what. Or: a developer pushes at 18:00, the tests take 45 minutes, they go home, and the next morning `main` has been red for 14 hours.

CI fixes this with three habits:

1. **Merge small changes often**, at least daily (trunk-based development).
2. **Every push is built and tested automatically.** A pull request cannot be merged while checks are red.
3. **`main` is always green.** A red `main` is fixed or reverted first, before anything else.

## A workflow

```yaml
# .github/workflows/ci.yml
name: ci
on: [pull_request, push]
permissions: { contents: read }               # least privilege for the token

jobs:
  check:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16.4
        env: { POSTGRES_PASSWORD: test }
        ports: ["5432:5432"]
        options: --health-cmd pg_isready --health-interval 2s --health-retries 15
    strategy:
      matrix: { shard: [1, 2, 3, 4] }
    steps:
      - uses: actions/checkout@<commit-sha>    # pinned by commit, not by tag
      - uses: actions/setup-node@<commit-sha>
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm run lint && npm run typecheck
      - run: npx vitest run --shard=${{ matrix.shard }}/4
        env: { DATABASE_URL: postgres://postgres:test@localhost:5432/postgres }

  image:
    needs: check
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    permissions: { contents: read, packages: write, id-token: write }
    steps:
      - uses: actions/checkout@<commit-sha>
      - uses: docker/build-push-action@<commit-sha>
        with:
          push: true
          tags: ghcr.io/acme/api:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
```

The same ideas apply to GitLab CI, CircleCI, Buildkite or Jenkins. Only the syntax differs.

## A pipeline is a graph

Jobs that do not depend on each other run in parallel. The pipeline takes as long as its **longest path**, not the sum. From the script:

| | Duration |
|---|---|
| All jobs one after another | 630 s |
| As a graph | **350 s** |
| Critical path | install → build → integration tests |

To make the pipeline faster, shorten the critical path. Speeding up lint (30 s, not on the path) saves nothing.

**Aim for under 10 minutes** from push to result. Beyond that, people switch to other work, and the cost of a red build grows with every context switch.

## Caching

Each CI job starts on a fresh machine. Everything that can be reused must be stored and restored by a **key that changes exactly when the content would change**:

| Cache | Key |
|---|---|
| npm packages | OS + Node version + hash of `package-lock.json` |
| Docker layers | Handled by BuildKit, stored with `cache-to` (Topic 02) |
| Build output, test results | Hash of the inputs (Turborepo, Nx) |

From the script, 30 commits, 3 of which change dependencies:

| | Install time in total |
|---|---|
| No cache | 1,800 s |
| With cache: 26 exact hits, 3 partial (restore-keys), 1 cold | **328 s** |

A **partial** hit restores the newest older cache and lets `npm ci` download only what changed. A key that is too broad (no lock hash) restores wrong packages. A key that is too narrow (the commit SHA) never hits.

## Splitting tests

Tests are usually the longest job. Spread them over several runners. From the script, 200 test files, 2,400 s in total, 4 runners:

| Split | Slowest runner |
|---|---|
| By count, 50 files each | 840 s |
| **By last duration**, longest first to the emptiest runner | 601 s |

Two slow suites happened to sit next to each other by name, and landed on one runner. Splitting by recorded timings (CircleCI, Knapsack, Playwright's and Jest's shard options plus a timing file) keeps all runners equally busy.

## Flaky tests

A flaky test fails sometimes without any bug. Each one is rare, together they are not. From the script, 10 tests that fail 2% of the time:

| | Red builds without a bug |
|---|---|
| No retry | **18.3%** (1 − 0.98¹⁰) |
| One automatic retry | 0.43% |

Almost one build in five fails for nothing. Developers learn to click "re-run", and then they re-run real failures too.

Retries bring builds back to green, but hide the problem. So:

- **Count retries**, and show which tests needed them.
- **Quarantine**: move a known flaky test out of the blocking run, open a ticket with an owner, fix or delete within days.
- Fix the causes: real time and time zones, test order and shared state, random ports, network calls to real services, `sleep` instead of waiting for a condition.

## Only what is affected

In a monorepo, a change to the docs should not run the API's integration tests. Build the dependency graph of packages, and test the changed package and everything that depends on it. From the script:

| Changed | Packages tested |
|---|---|
| `apps/docs` | 1 of 7 |
| `packages/db` | 3 of 7: api, worker, db |
| `packages/utils` | 6 of 7 |

Turborepo, Nx and Bazel do this, and cache results so that unchanged packages are not tested again at all. Run everything on `main` regularly, as a safety net.

## CI is part of your attack surface

The pipeline holds secrets and can push to production. Treat it like production:

- **Pin third-party actions by commit SHA.** Tags can be moved. In 2025, the popular `tj-actions/changed-files` action was compromised, and every workflow that used a tag ran code that printed secrets into logs.
- **Least privilege:** `permissions:` per workflow and job. Read-only by default.
- **No secrets for pull requests from forks.** Never run untrusted code with `pull_request_target` and secrets.
- **OIDC instead of stored cloud keys:** the job gets a short-lived token from the cloud for its run only (Module 08, Topic 11).
- **The pipeline builds the artifact.** Nobody pushes images from a laptop.

## In production

- **Branch protection:** required checks, no direct pushes to `main`.
- **A merge queue** tests each pull request on top of the latest `main` before merging, so two green PRs cannot combine into a red `main`.
- **The output of CI is one artifact with an immutable name**: the image digest or `api:<commit>`. CD deploys exactly that (Topic 09).
- **Watch CI itself**: duration per stage, queue time, failure rate, retries. Treat a slow pipeline as a bug.

## Common mistakes

- Running everything in one long job, one step after another.
- Cache keys without the lock file hash, or with the commit SHA.
- Ignoring flaky tests, or hiding them with blanket retries.
- Long-lived feature branches that integrate once a month.
- Actions referenced by tag, with write permissions and secrets.
- Different commands in CI and on the laptop. Use the same `npm run` scripts in both.

## Advantages and disadvantages

**Advantages**

- Bugs are found minutes after they are written, by the person who wrote them.
- `main` can be deployed at any time.
- Reviews focus on design, because the machine checks style, types and tests.

**Disadvantages**

- Fast, reliable pipelines take ongoing work: caches, sharding, flaky tests.
- CI minutes and runners cost money.
- A powerful pipeline with secrets is an attractive target.

## When to use it, and when not

**Use it when**

- Any code that more than one person works on, or that is deployed.

**Avoid it when**

- There is hardly a case against it. Even a solo project benefits from tests that run on every push.

## Interview questions

**How do you make a slow pipeline fast?** Find the critical path and shorten it: run independent jobs in parallel, cache dependencies and Docker layers by content hash, split tests by recorded duration, and in a monorepo test only affected packages.

**How do you deal with flaky tests?** Measure them: count retries and failures per test. Quarantine known flaky tests out of the blocking run, with an owner and a deadline. Fix the cause: time, order, shared state, network. Blanket retries only hide them.

## Exercises

1. Lint takes 30 s and the critical path 350 s. What does making lint twice as fast save?
2. Why is the commit SHA a bad cache key for `node_modules`?

<details><summary>Answers</summary>

1. Nothing. Lint is not on the critical path.
2. Every commit has a new SHA, so the cache never hits. The key must change only when dependencies change: the lock file hash.
</details>

## Summary

CI builds and tests every change automatically, so that small, frequent merges keep `main` green. A pipeline is a graph whose duration is its critical path. Caches keyed by content hash, tests split by duration, and affected-only runs keep it under ten minutes. Flaky tests add up quickly and must be measured, quarantined and fixed, not hidden by retries. The pipeline holds secrets and must be secured like production, and its output is one immutable artifact for delivery.

## Quiz

1. What decides how long a pipeline takes?
2. What goes into the cache key for npm packages?
3. Why split tests by duration rather than by count?
4. How likely is a red build with 10 tests that each fail 2% of the time?
5. Why pin CI actions by commit SHA?

<details><summary>Quiz answers</summary>

1. Its longest path of dependent jobs, the critical path.
2. The operating system, the Node version and the hash of the lock file.
3. Test durations are uneven. By count, one runner can get the slow suites and finish much later.
4. About 18%: 1 − 0.98¹⁰.
5. Tags can be moved to malicious code. A commit SHA always means the same code.

</details>

## Runnable code

- [code/pipeline.ts](code/pipeline.ts): A pipeline graph with its critical path, a dependency cache over 30 commits, tests split over 4 runners in two ways, flaky tests in numbers, and affected-only testing in a monorepo

---

← [Kubernetes Networking](../07-kubernetes-networking/) · [Continuous Delivery](../09-continuous-delivery/) →
