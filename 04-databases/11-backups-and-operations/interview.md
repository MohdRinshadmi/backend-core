# Backups and Daily Operations — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why do you need backups if you have replicas?
2. Explain RPO and RTO.
3. Logical or physical backup?

## Intermediate

4. How does point-in-time recovery work?
5. What does vacuum do?
6. Which database metrics do you watch first?

## Advanced

7. Someone deleted an important table at 14:05. Lead me through it.
8. How do you upgrade a major Postgres version with little downtime?
9. How do you protect backups from ransomware?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Replicas copy mistakes and attacks at once. Backups keep the past.

**2.** How much data may be lost, and how long recovery may take.

**3.** Logical is a dump of SQL or data: portable, slow. Physical copies the files: fast to restore, tied to the version.

**4.** Restore a base backup, then replay the archived log up to the chosen moment.

**5.** It frees space from old row versions, updates visibility information, and prevents transaction ID wraparound.

**6.** Connections, slowest queries by total time, replication lag, oldest transaction, disk.

**7.** Fix the time, stop harmful jobs, restore to 14:04:59 on a separate server, check, copy the data back, verify, inform those affected, and remove the permission that allowed it.

**8.** Logical replication to a server with the new version, checks, then a short switch. `pg_upgrade --link` is simpler, with minutes of downtime.

**9.** Immutable storage, a separate account with its own credentials, encryption keys kept elsewhere, and regular restore tests.

</details>
