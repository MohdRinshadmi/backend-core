# Topic 02 — Branching Strategies

> The longer two lines of work stay apart, the more it costs to bring them together, and the cost grows faster than the time. A branching strategy is mostly a decision about how long that is allowed to be.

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

**Writers on one book.**

Ten writers each take a copy of the manuscript home. If they bring their changes back every evening, merging takes minutes: few pages were touched by two people. If they come back after a month, every chapter has been rewritten twice, the plot no longer fits together, and merging takes longer than writing.

## What a branching strategy decides

- Where work happens before it is shared (branches, or directly on main).
- How long branches live.
- How code reaches production (from main, from release branches).
- How fixes reach older versions.

Topic 01 showed that branches cost nothing to create. What costs something is **divergence**: the changes on two lines of work that have to be reconciled when they meet.

## When git sees a conflict

From the script, real Git merges, where main and a branch each change one line of a 20-line file:

| main changes | branch changes | Result |
|---|---|---|
| line 5 | line 5 | **conflict** |
| line 5 | line 6 | **conflict**: adjacent lines conflict too |
| line 5 | line 7 | merges cleanly |
| line 5 | line 16 | merges cleanly |

A textual conflict needs edits to the same or neighbouring lines. **Semantic** conflicts are worse: both changes merge cleanly, and together they are wrong (one renames a function, the other adds a call to the old name). Git cannot see those; only builds and tests can.

## Branch lifetime

From the script, a model of a team of 10: 300 files, some much hotter than others (routes, shared types), each developer makes 4 small edits a day, and conflicts follow the rule above:

| Branches live | Merges with conflicts | Conflicting hunks per merge | A change waits to reach main |
|---|---|---|---|
| 1 day | 7% | 0.1 | 0.5 days |
| 3 days | 63% | 1.1 | 1.5 days |
| 7 days | 96% | 5.5 | 3.5 days |
| 14 days | 98% | **17.2** | 7 days |

Fourteen times the lifetime gives about **170 times** the conflicts per merge: a branch collects more changes, *and* main collects more changes to collide with. Long branches also delay feedback: a bug written on day 1 is found by the rest of the team on day 14.

## The main strategies

### Trunk-based development

Everybody integrates into **main** (the trunk) at least daily, through very short-lived branches (hours to a day or two) and pull requests, or by committing directly in small teams. Main is always releasable. Production deploys come from main.

- Unfinished features are merged **switched off** behind feature flags (Module 14, Topic 02), or hidden by not being wired up yet ("branch by abstraction").
- Needs fast, trustworthy CI (Module 11, Topic 08) and good tests (Module 13), because main must stay green.
- Recommended by the DORA research as a practice of high-performing teams, and the usual choice for services deployed continuously.

### GitHub flow

A short-lived feature branch per change, a pull request, review and CI, merge to main, deploy main. In practice it is trunk-based development with pull requests; it works well when branches stay small.

### Git flow

Long-lived `develop` and `main` branches, feature branches off `develop`, `release/*` branches to stabilise a version, `hotfix/*` branches off `main` that must be merged into both. Designed for software shipped as numbered versions at intervals.

- Many long-lived branches, so merges are big and fixes must be ported between them.
- Its author has since recommended simpler flows for continuously delivered software.
- Still reasonable for products that must maintain several released versions.

### Release branches

Develop on main; when a version is cut, create `release/2.4` and only fix bugs there. Fixes go to **main first** and are **cherry-picked** to the release branch, so nothing fixed in a release is missing from the next one. Used for mobile apps, libraries, on-premises software.

| | Trunk-based / GitHub flow | Git flow | Release branches |
|---|---|---|---|
| Long-lived branches | main only | main, develop | main + one per supported version |
| Branch lifetime | hours to 2 days | days to weeks | features short, releases months |
| Deploys | continuously from main | at release | at release |
| Needs | fast CI, flags | release management | cherry-pick discipline |
| Fits | web services, SaaS | versioned products, slow release cycles | apps, libraries, several supported versions |

## Green alone, red together: merge queues

Two pull requests can each pass CI against the main they were tested on, and break main when both land (the semantic conflicts above). From the script, 20 days, 40 pull requests a day, and a 1% chance that a pull request conflicts with each of the few that landed while it waited:

| Merging | Main broken | CI runs |
|---|---|---|
| Merge when the PR is green | **46 times** | 800 |
| Merge queue: test "main + this PR" before merging | **0** | 845 (6% more) |

A **merge queue** (GitHub merge queue, GitLab merge trains, Bors, Mergify) lines up approved pull requests, tests each against main plus those ahead of it, and only merges what passes. A red main blocks everybody, so busy repositories use a queue, or at least "require branches to be up to date before merging".

## Keeping branches short

- Split work into changes that can be merged in a day: refactor first, then add the feature; database expansion first, then code (Module 04, Topic 09).
- Merge unfinished work behind a flag instead of keeping it on a branch.
- Rebase or merge main into your branch daily if it must live longer (Topic 03).
- Small pull requests are reviewed faster (Topic 05), which keeps branches short.

## In production

- Main is protected: changes only through pull requests with passing checks and review.
- Branches live hours to a couple of days; anything longer is split or flagged.
- A merge queue (or "up to date before merge") keeps main green.
- Deploys come from main (or from a release branch for versioned products), never from a developer's branch.
- Old branches are deleted after merging.

## Common mistakes

- Feature branches that live for weeks, "until the feature is done".
- Long-lived environment branches (`staging`, `production`) that drift apart.
- Hotfixes made on a release branch and never merged back to main.
- Git flow adopted for a web service that deploys daily.
- Merging green pull requests without testing them together.

## Advantages and disadvantages

**Advantages** (short-lived branches, trunk-based)

- Small, rare conflicts, fast feedback, a releasable main.
- Less process: no release branches to manage for services.

**Disadvantages**

- Needs discipline to split work, feature flags, and fast, reliable CI.
- Unfinished code is in main (switched off), which some teams find uncomfortable.

## When to use it, and when not

**Use trunk-based or GitHub flow when**

- You deploy a service continuously. This is most backend work.

**Use release branches or Git flow when**

- You ship numbered versions and must support several at once (mobile apps, libraries, installed software).

## Interview questions

**What is trunk-based development?** A practice where everyone integrates small changes into the main branch at least daily, with short-lived branches if any, keeping main always releasable, and hiding unfinished work behind feature flags. It minimises merge conflicts and gives fast feedback.

**Why can two pull requests that each passed CI break main?** Each was tested against an older main without the other. Their changes may conflict semantically (a renamed function, a changed contract) without a textual conflict. A merge queue tests each pull request together with the current main and those ahead of it before merging.

## Exercises

1. Why do edits to adjacent lines conflict in Git?
2. Your team uses two-week feature branches and spends a day merging each sprint. What do you change first?

<details><summary>Answers</summary>

1. Git cannot know whether the two changes depend on each other's context, so it refuses to guess and asks a human.
2. Make branches shorter: split features into daily mergeable pieces behind feature flags, and integrate main into any longer branch daily.
</details>

## Summary

A branching strategy decides how long work stays apart. Git conflicts when two sides change the same or adjacent lines, as the real merges in the script showed; semantic conflicts merge cleanly and break anyway. In a team model, 1-day branches conflicted in 7% of merges with 0.1 hunks each, 14-day branches in 98% with 17.2. Trunk-based development and GitHub flow keep branches to hours or days and main releasable, with flags for unfinished work; Git flow and release branches suit versioned products. A merge queue stopped two green pull requests from breaking main together: 46 broken mains became 0 for 6% more CI runs.

## Quiz

1. What is divergence, and why does it matter?
2. When does Git report a conflict?
3. What makes trunk-based development possible?
4. When is Git flow a reasonable choice?
5. What does a merge queue do?

<details><summary>Quiz answers</summary>

1. The changes made on two lines of work since they split. More divergence, more conflicts and later feedback.
2. When both sides changed the same or adjacent lines of a file since their common ancestor.
3. Small changes, feature flags, fast and reliable CI, good tests, protected main.
4. For software released as versions on a schedule, especially with several versions supported.
5. Tests each approved pull request against main plus those ahead of it, and merges only those that pass.

</details>

## Runnable code

- [code/branching.ts](code/branching.ts): Real Git merges showing when lines conflict, a team model with branches living 1 to 14 days, and pull requests merged with and without a merge queue

---

← [Git Internals](../01-git-internals/) · [Merge, Rebase and Bisect](../03-merge-rebase-and-bisect/) →
