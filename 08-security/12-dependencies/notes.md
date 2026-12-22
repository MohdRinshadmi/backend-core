# Dependencies and the Supply Chain — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Foreign code has your rights. So: less, known, locked, and a little older.

## Protection by attack
| Attack | Remedy |
|---|---|
| New malicious version | Lock file, waiting period |
| Replaced file | Checksum |
| Install script | `--ignore-scripts`, allow individually |
| Similar or invented name | Check before adding |
| Internal name | Own scope, tied to the internal registry |
| Known hole | Weekly updates, audit |
| Action changed | Pin to a commit |

## Is a hole urgent?
Production? Reachable? Already exploited?

## What trips people up
- The lock file of a *library* does not apply to its users. Only that of the application counts.
- `^0.2.3` allows only 0.2.x. Before 1.0.0, the second digit counts as the main version.
- Dev dependencies run on the CI server, next to the tokens for publishing.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
