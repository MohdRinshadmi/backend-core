# Pull Requests and Code Review — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Both `*.sql` and `/src/payments/` match, and `/src/payments/` comes later, so it wins. If the DBA team must review every SQL file, list both teams on the payments line.

**2.** The model only penalises lines beyond 400. In reality, attention also varies with time of day, review speed and context switching, and smaller PRs are reviewed sooner and more thoroughly.

**3.** None of them: they are all mechanical checks. That is the point: a human would spend time on them, and might forget one.

## B. Build

**4.** Owners can be `@user`, `@org/team` or an email. For shadowing: for each line, test whether every path matched by it in the repository is also matched by a later line; if so, warn.

**5.** Lower the careful-reading share for each PR after the first few in a session. Many small PRs reviewed in a row lose some of their advantage, which argues for spreading reviews across the day.

**6.** `if (files.includes("package.json") && !files.includes("package-lock.json")) comment(...)`, unless only non-dependency fields changed.

**7.** What and why (credential stuffing, limits per IP and per account), the issue, how to test (curl in a loop, expect 429 with Retry-After), risks (users behind shared IPs, the limit values in configuration).

## C. Reason

**8.** Move style to a formatter and linter (Topic 06), agree on conventions once, and ask reviewers to label nits and focus on design and correctness.

**9.** Yes: review is about shared understanding and catching what anyone misses, not about seniority. Seniors' changes are often the riskiest.

**10.** Put the generator change and configuration in one small PR, commit the generated code separately (marked as generated in `.gitattributes` with `linguist-generated`), and review the generator, not the output.
