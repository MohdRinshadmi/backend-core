# Dependencies and Versioning — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Below 1.0.0 the caret treats the minor as breaking: `^0.3.1` means `>=0.3.1 <0.4.0`.

**2.** The version wanted by most dependents goes to the top so they share it; the others get private copies inside the packages that need them.

**3.** A range that mentions a pre-release only admits pre-releases of that same major.minor.patch (2.0.0). Other pre-releases are excluded to avoid picking unstable versions by accident.

## B. Build

**4.** `<` and `<=` set the upper bound; `>` sets an exclusive lower bound; `a - b` means `>=a <=b`. Combine terms separated by spaces with AND.

**5.** Store `{ name: version }`. On install, use the locked version if it still satisfies the range; otherwise resolve and update the lock.

**6.** `parse(latest).major - parse(used).major`, and for 0.x compare minors.

**7.** Greedy: sort versions descending, repeatedly pick the version that satisfies the most remaining ranges, remove them, count picks. (Exact minimum is a set-cover problem; greedy is fine for real sizes.)

## C. Reason

**8.** If another package needs a different patch, users get duplicate copies and cannot take bug fixes without the library releasing again. Libraries should use ranges.

**9.** Either the library made a mistake or relied on behaviour that was not part of its API. Protection: the lockfile (no surprise updates), update PRs that run your tests, a release-age delay, and canary deploys.

**10.** Usually not: majors may break and need reading. Automerge patch and minor with good tests; majors get a human.
