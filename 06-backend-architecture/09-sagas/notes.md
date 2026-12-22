# Sagas — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Forward step by step. If one fails, backwards step by step.

## State table
`saga_id · status (running, compensating, done, undone, stuck) · step · data · attempts · updated_at`

## Order of steps
often fails + easily undone → pivot → repeatable until it works → visible to people

## Failed or unknown
| Answer | Meaning | Do |
|---|---|---|
| 4xx with a reason | Definitely failed | Compensate |
| 5xx, timeout, broken connection | Unknown | Repeat with the same key |
| Still unknown after the limit | | Compensate, including this step |

## Choreographed sagas
Without a centre, services react to `PaymentFailed` and the like. Fine for two or three steps.

## What trips people up
- A compensation may arrive **before** its action, if that was delayed. The service must remember it and refuse the late action.
- Refunds may cost fees. That is a decision for the business.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
