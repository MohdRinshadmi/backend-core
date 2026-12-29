# Pull Requests and Code Review — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Small changes, fast reviews, machines for the checklist, humans for judgement.

## Rules
one purpose per PR · a few hundred lines at most · description: what, why, issue, how to test · self-review, green CI · respond within hours · label comments (blocking, suggestion, nit) · approve improvements · CODEOWNERS broad → specific · bots for size and checklists

## Numbers from the script
- One 2,000-line PR: 15.3 of ~20 defects slip through (model). Five 400-line PRs: 7.9.
- A `/src/` rule appended at the end took payment files away from @org/payments.
- Bot: XS PR clean, XL PR six comments.

## What trips people up
- LGTM on huge PRs.
- Days of waiting.
- Formatting comments.
- Last-match CODEOWNERS.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
