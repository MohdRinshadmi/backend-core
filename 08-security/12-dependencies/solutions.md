# Dependencies and the Supply Chain — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** It stops a new malicious version in the permitted range, and a replaced file for an old version. It does not stop a malicious version that you lock yourself.

**2.** `esbuild` and `fsevents`. `esbuild` is a program written in Go, and its script makes sure that the right binary for your system is in place.

**3.** Security companies and other users automatically examine new releases. You benefit from their discoveries, as long as you are not among the first.

## B. Build

**4.** Compare the keys in `packages`, then `version` and `hasInstallScript`. Output as a comment on the pull request: nobody reads 3,000 lines of lock file.

**5.** Mostly packages with native parts. Allow these individually, for example with `npm rebuild <package> --ignore-scripts=false`.

**6.** Store the publisher for each release. A change is no proof, but a good reason to look.

**7.** `npm sbom --sbom-format=cyclonedx`. Then evaluate the field `licenses`.

## C. Reason

**8.** Does it exist at all? Since when, by whom, how many downloads, is there a repository with a history, does it have an install script? And can it be done without it?

**9.** Not necessarily. Small, finished packages need no releases. It is bad if there are open security reports, or if it handles input from outside and nobody answers.

**10.** Assume that everything on the affected machines has been read. Stop builds, determine from lock files and CI logs where it was installed, replace all secrets there from a clean machine, go back to the previous version, and look for what the tokens were used for.
