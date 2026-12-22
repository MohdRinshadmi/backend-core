# Event Sourcing — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
State is a result. Events are the facts.

## The two functions
| | `decide` | `evolve` |
|---|---|---|
| Input | state + command | state + event |
| Output | events, or a refusal | new state |
| Rules | Yes | Never |
| Time, randomness | Given as part of the command | Never |

## Streams
One per aggregate. Short ones are better: an order lives for days, an account for years. Close long ones by period.

## Good events
Name a reason, not a change to a field. Contain the facts of that moment, such as the exchange rate used.

## Versions
Additional field with default → upcasting → new type. In that order.

## What trips people up
- Unique email over all streams needs an extra table with a constraint.
- Side effects such as emails must not be repeated during a replay. They belong in separate consumers with their own position.
- Times: when it happened, and when it was recorded, can differ.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
