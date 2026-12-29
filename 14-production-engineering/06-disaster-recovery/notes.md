# Disaster Recovery — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Agree RPO and RTO per system, pick the cheapest strategy that meets them, and prove it with drills.

## Rules
replication ≠ backup · immutable backups in another account · RPO = worst replication lag · restore speed decides backup-and-restore RTO · detection and decision often dominate · fencing on failover · short TTL on failover names · no dependencies on the primary region · rehearse

## Numbers from the script
- Async replica: median 103 writes lost, p99 24,213.
- RTO: 19 h 9 min restore, 50 min pilot light, 40 min warm standby, 3 min active-active.
- TTL 60 min: 84% of clients still on the dead region after 10 min.
- Split brain: 159 conflicting accounts, 0 with fencing.

## What trips people up
- Typical lag as RPO.
- Untested restores.
- Homemade failover without fencing.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
