# Pull Requests and Code Review — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why do we do code review?
2. What makes a good pull request?
3. What should reviewers not spend time on?

## Intermediate

4. Why do small pull requests matter?
5. How do you give review feedback well?
6. What is CODEOWNERS, and what is its matching rule?

## Advanced

7. Reviews take two days on average. How do you fix it?
8. How do you review a change in a part of the system you do not know?
9. What can be automated in review, and what cannot?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Correctness and design, shared knowledge, maintainability and consistency.

**2.** Small, one purpose, clear description with why and how to test, green CI, self-reviewed.

**3.** Formatting, lint, types, tests: tools do it.

**4.** Attention drops with size; small PRs are reviewed sooner, more thoroughly, and are easier to revert and bisect.

**5.** Ask, explain why, label importance, review the code not the person, approve improvements.

**6.** A file mapping path patterns to required reviewers; the last matching line wins.

**7.** Measure, set a norm (hours), smaller PRs, auto-assignment, reminders, reviews as part of daily work, fewer required approvals where safe.

**8.** Read the description and tests first, ask the author for a walkthrough, focus on behaviour and failure modes, and ask a code owner to review too.

**9.** Automated: formatting, lint, types, tests, coverage, size, title, secrets, dependencies, risky-file reminders. Not: whether it is the right design, whether it solves the real problem, readability for humans.

</details>
