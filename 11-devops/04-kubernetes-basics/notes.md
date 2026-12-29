# Kubernetes Basics — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Desired state in the API server → controllers compare with actual state → act on the difference → repeat for ever.

## The chain for one pod
`kubectl apply` → Deployment → ReplicaSet → Pod (no node) → scheduler sets node → kubelet starts containers → reports status

## Objects
Deployment (stateless) · StatefulSet (stable names, disks) · DaemonSet (one per node) · Job/CronJob · Service · ConfigMap/Secret · Namespace

## Finding things
labels on objects, selectors pick them · Service = selector + ready · never pod names or IPs

## What trips people up
- The scheduler counts requests, not usage. No requests, no sensible scheduling.
- A pod must fit on one node. Total free capacity does not help.
- A typo in a selector gives zero endpoints and no error.
- Bare pods are not recreated.
- `kubectl edit` changes are overwritten by the next apply from git, or worse, are not.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
