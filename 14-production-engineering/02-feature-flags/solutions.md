# Feature Flags — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** A user sees only one version if all 20 draws are off (0.9²⁰ ≈ 12%) or all are on (0.1²⁰ ≈ 0). Everyone else, about 88%, sees both.

**2.** The hashes of two flags are independent, so being in one 10% says nothing about the other: about 10% of the first group is in the second by chance. That is what you want: no systematic overlap.

**3.** The 1,800 failures in the 3 minutes before the alert. Faster detection (an automatic kill on error rate for the flagged path) removes most of them.

## B. Build

**4.** Evaluate rules in order, first match wins: `if (ctx.plan === "beta") return true; if (ctx.country === "NZ") return true; return inRollout(flag, ctx.id, 10)`.

**5.** Map the bucket into ranges: 0–4499 → A, 4500–8999 → B, 9000–9999 → control. Adding a variant later must not reshuffle existing users: append ranges, do not resize old ones while the experiment runs.

**6.** Keep `rules` in a variable; on poll success validate and replace; on failure log and keep; `isEnabled` returns the code default when `rules` is still null.

**7.** Store flags in a reviewed file or fetch them through the tool's API; compare `expires` with today; exit 1 with the list of overdue flags and their owners.

## C. Reason

**8.** Expand: add the column (nullable or with a default), deploy code that writes both and reads old. Then flag the new reads. Ramp the flag. At 100%, remove the flag, then contract the schema (Module 04, Topic 09).

**9.** It can be, as long as it is evaluated locally and works when the service is down. Some teams keep critical kill switches in static configuration too, because they must work during the worst outages.

**10.** A permanent switch is an ops flag or a setting, not a release flag: rename it, give it an owner, and test both sides. A forgotten release flag is untested code waiting to be flipped.
