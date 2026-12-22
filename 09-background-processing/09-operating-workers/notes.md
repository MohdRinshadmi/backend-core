# Operating Workers — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Workers are replaced all the time, and nobody sees them. Both must be planned for.

## Shutdown
SIGTERM → nothing new → finish → hand back → exit
own deadline < deadline of the platform < lease, or extend the lease while finishing

## New payload
worker can do both → producers send new → old ones used up → remove

## Planning
busy = rate × duration · target: 60–80% busy · time to clear = backlog / (capacity − arrival)

## Alarms
age > promise · dead letters > 0 (important types) · test job missing · share of retries doubled

## What trips people up
- On Windows there is no real SIGTERM. `kill` ends the process at once. Test in a container.
- `npm start` as process 1 does not always pass on signals.
- `worker.close()` in BullMQ waits without a limit. Set your own deadline.
- The average age hides one queue that stands still. Always measure per queue.
- After scaling down, the remaining workers have fewer connections in total, but the same per process.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
