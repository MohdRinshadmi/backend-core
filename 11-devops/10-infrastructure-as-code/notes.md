# Infrastructure as Code — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Configuration (wish) + state (what we built, by ID) + cloud (truth) → refresh → plan → apply.

## Plan signs
`+` create · `~` update in place · `-/+` replace (new, empty) · `-` destroy · dependencies first, destroys in reverse

## Protect
read every plan · `prevent_destroy` + provider deletion protection · `moved` for renames · `import` to adopt

## State
remote · locked · encrypted (contains secrets) · split per environment and component · never edited by hand

## What trips people up
- Renaming an address = destroy + create, and `prevent_destroy` goes with the old block.
- Some attribute changes force replacement. For a database, that means empty.
- Two applies without a lock leave orphans.
- Drift gets reverted, including emergency fixes not put into code.
- Default replacement is destroy-then-create: a gap.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
