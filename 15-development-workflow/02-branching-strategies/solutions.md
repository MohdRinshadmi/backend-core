# Branching Strategies — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The branch has L days of edits, and main has L days of everyone else's edits since the branch started. The chance of collision grows with both, so roughly with L².

**2.** A change's meaning can depend on the lines around it. Git does not guess; it asks.

**3.** A pull request that would break main is tested twice: once on its own, once with main in the queue, where it fails and is sent back. The extra runs are cheaper than a red main for everybody.

## B. Build

**4.** A modify/delete-style conflict within the file: the hunks overlap, so Git reports a conflict and shows both sides.

**5.** Conflicts are resolved in small pieces daily, and the final merge has few. The total work drops too, because each daily conflict is small and fresh in memory. But integration feedback for others still waits until the branch lands.

**6.** Conflicts rise for every lifetime, and long branches become almost impossible to merge. Hot files are where splitting files or reducing shared state helps.

**7.** Require a pull request; require 1+ approvals and code owner review; dismiss stale approvals; require status checks (build, tests, lint); require merge queue or up-to-date branches; block force pushes and deletion; require linear history if you squash or rebase.

## C. Reason

**8.** Split it: preparatory refactors, then the new code merged behind a feature flag that is off, then wiring it up step by step, each piece merged within a day or two. Turn the flag on when complete.

**9.** One main branch, deploy the same build to staging then production (Module 11, Topic 09), and use configuration and flags for differences. Environment branches drift and hide what is really deployed.

**10.** Not every team. Small teams with few merges a day rarely collide. As merges per hour grow and main breaks more often, a queue pays off.
