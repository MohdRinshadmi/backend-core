# Topic 05 — Pull Requests and Code Review

> Code review is not a gate where a senior catches a junior's mistakes. It is how a team shares knowledge, keeps the codebase consistent, and catches what tests cannot. It works when changes are small, reviews are fast, and machines handle everything that machines can check.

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

**An editor reading a manuscript.**

Give an editor a short chapter and they read every sentence, question the structure, and catch the contradiction on page 3. Give them the whole book at once, due tomorrow, and they skim, fix a few typos, and write "looks good". And no editor should spend their time on spelling, which a spell checker does better.

## What review is for

In order of value:

1. **Correctness and design**: does it do the right thing, in the right place, with the right trade-offs? Edge cases, failure modes, security (Module 08), data migrations (Module 04, Topic 09).
2. **Shared understanding**: at least two people know each part of the system. The reviewer learns the change; the author learns the codebase's conventions.
3. **Maintainability**: will the next person understand it? Names, structure, tests that document behaviour.
4. **Consistency** with the rest of the codebase.

Not for humans: formatting, import order, lint rules, type errors, test failures. Those belong to tools and CI (Topic 06), which give faster and more consistent feedback.

## Small pull requests

From the script, a model with its assumptions in the open (1 defect per 100 changed lines; a reviewer reads the first 400 lines of a pull request carefully and finds 60% of defects there, then skims and finds 15%), shaped after published review studies such as SmartBear's study at Cisco:

| The same 2,000 lines, reviewed as | Defects that reach main (of about 20) |
|---|---|
| One pull request of 2,000 lines | **15.3** |
| Five pull requests of 400 lines | 7.9 |
| Ten pull requests of 200 lines | 7.9 |

The exact numbers depend on the assumptions; the shape is consistent across studies: attention drops after a few hundred lines, and huge pull requests get a quick "LGTM". Small pull requests are also reviewed sooner (people put off big ones), merged sooner (shorter branches, Topic 02), and are easier to revert and bisect (Topic 03).

How to keep them small:

- One purpose per pull request. Refactor first, feature second.
- **Stacked pull requests**: PR 2 builds on PR 1 and is reviewed in parallel (tools: Graphite, ghstack, git-town, `git rebase --update-refs`).
- Merge unfinished work behind a flag (Module 14, Topic 02).
- Generated files, lockfiles and snapshots do not count, but say so in the description.

## The author's job

A pull request is a request for someone else's time. Make it cheap to review:

```markdown
## What and why
Guests lost their cart when they logged in, because the session cart replaced the user's.
Merge the two carts, keeping the higher quantity.

Fixes #512

## How to test
1. Add a mug as a guest.  2. Log in as a user with a lamp in the cart.  3. Both are in the cart.

## Notes for reviewers
The interesting part is `mergeCarts` in src/cart/merge.ts; the rest is tests.
```

- Review your own diff first. Most obvious mistakes are found this way.
- Explain why, link the issue, say how you tested, point to the risky part.
- Keep CI green before asking for review.
- Respond to every comment: change it, or explain why not.

## The reviewer's job

- **Respond quickly**: within a few working hours. Waiting for review is the largest delay in many teams' lead time. Google's guideline is at most one business day, and much less is better.
- **Read the description first**, then the tests, then the code.
- Ask questions rather than give orders: "What happens if the cart is empty?" Explain the reason behind a request.
- Label how much a comment matters: **blocking** issue, suggestion, **nit** (minor, optional), question, praise. Conventional Comments (`nit:`, `suggestion:`, `issue (blocking):`) make this explicit.
- Approve when the change **improves the codebase**, even if it is not how you would have written it. Perfection is not the bar.
- Review the code, not the person.

## Who reviews: CODEOWNERS

A `CODEOWNERS` file assigns reviewers by path, and branch protection can **require** their approval. GitHub uses the **last matching line**, not the most specific one. From the script:

```
*                   @org/maintainers
/src/payments/      @org/payments
/db/migrations/     @org/dba
*.sql               @org/dba
# added at the bottom months later, when the backend team was created
/src/               @org/backend
```

| File | With `/src/` added at the end | Broad rules first |
|---|---|---|
| `src/payments/refund.ts` | **@org/backend** | @org/payments |
| `src/payments/fees.sql` | **@org/backend** | @org/payments |
| `src/cart/cart.ts` | @org/backend | @org/backend |
| `db/migrations/0042_add_index.sql` | @org/dba | @org/dba |
| `docs/README.md` | @org/maintainers | @org/maintainers |

One line appended at the bottom silently removed the payments team from reviewing payment code. Keep CODEOWNERS ordered from broad to specific, and review changes to it carefully (protect the file itself with an owner).

## Let bots do the checklist

From the script, a Danger-style bot labels the size and checks the description:

```
"fix(cart): keep items after login" -> size/XS
   (no comments: ready for a human)
"Big refactor + new search" -> size/XL
   - This PR changes over 1,000 lines. Can it be split?
   - The title will become the commit message: use type(scope): subject.
   - Link the issue (Fixes #123).
   - Add a 'How to test' section.
   - Source changed but no test file changed.
   - Contains a migration: is it backwards compatible (expand/contract)?
```

Automate everything that has a rule: formatting, linting, types, tests, coverage of changed lines, PR title format (Topic 04), size labels, dependency and secret scanning (Module 08, Topic 12), reminders for risky files. Humans then spend their attention on what only humans can judge. AI review assistants can add a first pass on the diff; treat their comments like a junior colleague's: often useful, sometimes wrong, never a replacement for the second human who must understand the change.

## Measuring review

Useful numbers (as distributions, like incident metrics in Module 14, Topic 08):

- **Time to first review**: from "ready for review" to the first human response.
- **Time to merge**: from opening to merging.
- **PR size**: lines changed (excluding generated files).
- **Rounds**: how many review cycles.

DORA's lead time for changes includes all of it. Do not turn these into individual targets: people will game them.

## In production

- Branch protection: at least one approval, code owner review for owned paths, green CI, stale approvals dismissed on new pushes.
- Pull requests are small; large ones are split or stacked.
- Templates for descriptions; bots for checklists and size.
- Review turnaround is a team norm (a few hours), and visible.
- CODEOWNERS ordered broad to specific, owned itself.

## Common mistakes

- 2,000-line pull requests and "LGTM" approvals.
- Reviews that wait for days.
- Humans commenting on formatting that a tool should fix.
- Unclear comments: is this blocking or a nit?
- Blocking a change because it is not how the reviewer would write it.
- CODEOWNERS where a late, broad rule overrides specific owners.
- Approving without understanding, because the author is senior.

## Advantages and disadvantages

**Advantages**

- Catches design problems and defects that tests miss.
- Spreads knowledge, so no part of the system has a single expert.
- Keeps the codebase consistent.

**Disadvantages**

- Adds waiting time to every change, unless reviews are fast.
- Can become a bottleneck or a place for power games.

## When to use it, and when not

**Use it when**

- Every change to shared code, in any team of two or more.

**Avoid it when**

- Pair or mob programming already had two people write the code together; many teams allow a lighter review then.
- Emergency mitigations during an incident can be reviewed after the fact, if the policy says so (Module 14, Topic 08).

## Interview questions

**What makes a good pull request?** Small and focused on one purpose, with a description that explains what and why, links the issue, and says how it was tested; green CI before review; self-reviewed; and the risky parts pointed out.

**How does CODEOWNERS decide who reviews?** Each line is a path pattern and owners; for each changed file, the last line that matches wins. Branch protection can require approval from those owners. Because the last match wins, broad patterns must come before specific ones.

## Exercises

1. Why is the second line below useless?
   ```
   /src/api/  @org/api
   /src/      @org/backend
   ```
2. Your team's median time to first review is 26 hours. Name two changes.

<details><summary>Answers</summary>

1. Every file under `/src/api/` also matches `/src/`, which comes later and wins, so `@org/api` is never assigned. Swap the lines.
2. A team norm (review within 4 working hours, check the queue twice a day), smaller pull requests, automatic reviewer assignment, and a dashboard or reminder bot for waiting PRs.
</details>

## Summary

Review is for correctness, design and shared understanding; formatting and lint belong to tools. Keep pull requests small: in a model shaped after review studies, one 2,000-line pull request let 15.3 of about 20 defects through, five 400-line ones 7.9. Authors make review cheap with a clear description, a test plan and green CI; reviewers respond within hours, label comments by importance, and approve improvements rather than demand perfection. CODEOWNERS uses the last matching line: one rule appended at the end silently removed the payments team from payment code. Bots handle checklists, so humans can think.

## Quiz

1. What is code review for, and what is it not for?
2. Why do small pull requests get better reviews?
3. What should a pull request description contain?
4. What does "nit:" mean in a review comment?
5. What is the CODEOWNERS matching rule?

<details><summary>Quiz answers</summary>

1. For correctness, design, shared knowledge and maintainability; not for formatting or anything a tool can check.
2. Reviewers' attention drops after a few hundred lines; small PRs are also reviewed sooner and are easier to revert.
3. What and why, the linked issue, how it was tested, and where to look.
4. A minor, optional suggestion that does not block approval.
5. The last matching pattern in the file wins.

</details>

## Runnable code

- [code/review.ts](code/review.ts): A CODEOWNERS matcher with the last-match rule and an ordering mistake, a model of defects that slip through review by pull request size, and a review bot for size labels and descriptions

---

← [Commits and Conventional Commits](../04-commits-and-conventional-commits/) · [Linting and Static Analysis](../06-linting-and-static-analysis/) →
