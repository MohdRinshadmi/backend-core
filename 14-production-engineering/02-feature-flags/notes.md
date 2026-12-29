# Feature Flags — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Deploy code switched off. Release it with a runtime decision: per user, by percentage, reversible in seconds.

## Rules
bucket = hash(flag:id) % 10000 · choose the id (user, account, device) · evaluate locally from cached rules · safe code default · audit every change · owner and expiry for release flags · delete at 100%

## Numbers from the script
- Coin flip per request: 876 of 1,000 users saw both versions. Hash: 0.
- Random redraw per ramp step: 1,750 lost the feature. Hash: 0.
- Same hash for two flags: 100% overlap. Per-flag: about 10%.
- Flag service down 60 s: 12,000 slow requests remote, 0 local.
- Kill switch: 2,100 failed checkouts against 9,000 with a rollback deploy.

## What trips people up
- `Math.random()` rollouts.
- No flag key in the hash.
- Unsafe defaults.
- Flags that live forever.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
