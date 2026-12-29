# Dependencies and Versioning — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Versions promise, ranges trust, lockfiles record. Update small and often.

## Rules
`^` = same major (below 1.0.0: same minor) · `~` = same minor · pre-releases only when named · commit the lockfile · `npm ci` in CI and Docker · one pinned package manager · review lockfile diffs · Renovate/Dependabot, grouped, automerge where safe · majors one at a time · watch for duplicate stateful libraries

## Numbers from the script
- 15 range cases, npm rules.
- No lockfile: 4.17.20 on the laptop, 4.18.0 in CI.
- Overlapping ranges: 1 copy; different majors: 2 copies.
- 5.7 libyears, three breaking upgrades waiting.

## What trips people up
- `npm install` in CI.
- `^0.x` semantics.
- Ignored update PRs.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
