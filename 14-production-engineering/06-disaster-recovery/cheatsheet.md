# Disaster Recovery — Cheat Sheet

| Strategy | Second region | RTO | RPO | Cost |
|---|---|---|---|---|
| Backup & restore | backups only | hours–days | hours (backup interval) | $ |
| Pilot light | replicated data, servers off | tens of minutes | seconds–minutes | $$ |
| Warm standby | data + small running copy | minutes–tens of minutes | seconds | $$$ |
| Active-active | full, serving | seconds–minutes | ~0 (with care) | $$$$ |

| Threat | Replication | PITR / backups | Immutable, other account |
|---|---|---|---|
| Zone / region loss | ✔ | ✔ (slow) | ✔ |
| Bad DELETE / migration | ✘ | ✔ | ✔ |
| Ransomware / compromised account | ✘ | ✘ if same account | ✔ |

```sql
-- PostgreSQL: replication lag on the replica
SELECT now() - pg_last_xact_replay_timestamp() AS lag;
-- on the primary
SELECT client_addr, replay_lag FROM pg_stat_replication;
```

Fencing: epoch/term per promotion · writes with old epoch rejected · leases with expiry · STONITH.

DR runbook must work without: the primary region, its wiki, its secret manager, its CI, its registry, its identity provider.

Drill checklist: announce · fail over · measure detect/decide/act times · verify data · fail back · write up gaps.
