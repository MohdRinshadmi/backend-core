# Continuous Integration — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The integration tests (200 s): the longest job on the critical path. Then build (90 s). Shard the integration tests over several runners.

**2.** The two slowest suites (240 s and 180 s) sat next to each other by name and fell into the same group of 50.

**3.** A build is only red if some test fails twice in a row: about 10 × 0.02 × 0.02 = 0.4%.

## B. Build

**4.** install → build → image → e2e tests: 60 + 90 + 60 + 300 = 510 s. The new critical path is longer than before.

**5.** The cache restores packages built for Node 22, including native modules compiled for its ABI. They may crash or be rebuilt slowly. The key must contain everything that decides the content.

**6.** 1 − 0.98¹⁰ × 0.99⁵ ≈ 1 − 0.817 × 0.951 ≈ 22.3%.

**7.** `packages/auth`, `apps/api`, `apps/admin` and `apps/mobile`: 4 of 8.

## C. Reason

**8.** First, measure: critical path, cache hits, queue time. Second, parallelize and cache: split tests by duration, cache dependencies and layers. Third, test only affected packages on pull requests, everything on `main`. Make the required checks blocking with branch protection.

**9.** Time: a test that depends on the date, the week number, a time zone or a daylight saving switch, or on data that expires over the weekend.

**10.** Workflows triggered by `pull_request` from forks get no secrets and a read-only token. Never use `pull_request_target` to run the fork's code. Require approval for first-time contributors' workflows.
