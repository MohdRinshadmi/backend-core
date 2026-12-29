# Branching Strategies — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is trunk-based development?
2. What is Git flow?
3. Why are long-lived branches a problem?

## Intermediate

4. How do you ship a large feature without a long branch?
5. When would you choose release branches?
6. What is a semantic conflict?

## Advanced

7. Main breaks several times a week although every PR is green. Explain and fix.
8. Compare trunk-based development and Git flow for a SaaS backend.
9. How do you handle a hotfix for a version released three months ago?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Everyone integrates small changes into main at least daily, main stays releasable, unfinished work is behind flags.

**2.** A model with main and develop, feature, release and hotfix branches, for scheduled versioned releases.

**3.** Conflicts and integration risk grow faster than their lifetime, and feedback comes late.

**4.** Split it into small mergeable steps, merge behind a feature flag, branch by abstraction.

**5.** When several released versions must be supported: apps, libraries, installed software.

**6.** Changes that merge without textual conflict but are wrong together, such as a rename and a new call to the old name.

**7.** PRs were tested against an older main without each other. Use a merge queue or require up-to-date branches.

**8.** Trunk-based: smaller merges, continuous deploys, simpler process; Git flow adds branches and release ceremony that a continuously deployed service does not need.

**9.** Fix on main first (if the bug exists there), then cherry-pick to the release branch for that version, tag a patch release, and make sure the fix is not lost going forward.

</details>
