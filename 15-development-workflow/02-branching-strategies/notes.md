# Branching Strategies — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
The cost of merging grows faster than branch lifetime. Integrate small changes often.

## Rules
branches live hours to 2 days · main protected and always releasable · flags for unfinished work · fixes to main first, cherry-pick to releases · merge queue or up-to-date-before-merge · delete merged branches

## Numbers from the script
- Same or adjacent line: conflict. Two lines apart: clean.
- 1-day branches: 7% of merges conflict, 0.1 hunks. 14-day: 98%, 17.2 hunks.
- Merge queue: main broken 46 → 0 times, 6% more CI.

## What trips people up
- "We merge when the feature is done."
- Environment branches.
- Hotfixes not merged back.
- Git flow for continuously deployed services.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
