# Secrets Management — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Line 4: `"aaaa…"` has an entropy of 0. Line 3 is not reported either, as only the name of a variable is there and no value.

**2.** It looks at names of fields. The password is within the text of a harmless field.

**3.** The first server would sign with k2, while others only know k1. Their users would be refused until the key has arrived everywhere.

## B. Build

**4.** Collect errors instead of throwing at the first one. Name only the variable and the rule, never the value.

**5.** `gitleaks git --pre-commit --staged .` in `.git/hooks/pre-commit`, or through a hook tool. Also in the pipeline, since hooks can be bypassed with `--no-verify`.

**6.** Remember for each key when it last signed something. `remove` only if that was longer ago than the lifetime of a token.

**7.** Read the file or the manager at intervals, or after a failed login. Build a new pool, switch over, and let the old one finish its queries.

## C. Reason

**8.** Private repositories are on many laptops, in CI systems and in integrations. People leave the company. And some day a repository becomes public, with its entire history.

**9.** Continue with the values in memory. New instances cannot start, so keep enough of them running. Report it at once, before leases expire.

**10.** Replace everything they knew, and check access. Next time: nobody knows production passwords. People get temporary access by their own login, with a reason and a log.
