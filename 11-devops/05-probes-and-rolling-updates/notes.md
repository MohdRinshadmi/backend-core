# Probes and Rolling Updates — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
readiness = traffic · liveness = restart · startup = protect the start. A rollout only moves on when new pods are ready.

## What to check
liveness: the process only · readiness: started, not shutting down, own state · never a shared dependency in liveness

## Deleting a pod
preStop + SIGTERM ‖ endpoint removal (slow to propagate) → keep serving (preStop sleep) → drain → exit · all within terminationGracePeriodSeconds (30 s)

## Rollout
maxSurge, maxUnavailable · minReadySeconds · progressDeadlineSeconds · `rollout status` / `rollout undo`

## What trips people up
- `timeoutSeconds` defaults to 1 s.
- A pod without a readiness probe counts as ready when its container starts.
- `server.close()` on SIGTERM refuses requests that are still being routed to the pod.
- Keep-alive connections stay open unless closed during the drain.
- PDBs do not help against crashes.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
