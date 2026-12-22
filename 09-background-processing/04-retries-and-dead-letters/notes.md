# Retries and Dead Letters — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A job has time. Use it. And whatever finally fails must reach a person.

## From outage to policy
1 How long should it survive? 2 When is the effect worthless? 3 cap, base and attempts from that.

base 10 s, cap 1 h, full jitter: on average half of the theoretical time, so plan for twice as much.

## Decision
temporary → retry · 429 → later, not counted · permanent → dead · no longer needed → done · unknown → retry, limited

## Dead letters
alarm → group → find the cause → fix → try one → send back slowly, same ID

## What trips people up
- A swallowed error counts as success.
- The sum of retries: HTTP client × job × redrive.
- `attempts: 5` in BullMQ means 5 runs. `retryLimit: 5` in pg-boss means 5 *additional* ones.
- With a cap of 1 h, jobs may recover up to an hour after the outage. If that is too late, pause the queue or lower the cap.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
