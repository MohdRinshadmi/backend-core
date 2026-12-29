# Disaster Recovery — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What are RPO and RTO?
2. Why is replication not a backup?
3. Name the four DR strategies.

## Intermediate

4. How do you determine your real RPO with asynchronous replication?
5. What role does DNS play in failover?
6. What is split brain?

## Advanced

7. Design DR for a payments service with RPO near zero.
8. How do you protect backups against ransomware?
9. How do you rehearse DR without hurting customers?

---

## Answer sketches

<details><summary>Show</summary>

**1.** RPO: maximum data loss in time. RTO: maximum time to restore service.

**2.** It copies mistakes and corruption immediately. Backups let you go back in time.

**3.** Backup and restore, pilot light, warm standby, active-active.

**4.** From the worst replication lag under peak load, monitored continuously, not the typical lag.

**5.** Traffic is switched by changing DNS; clients cache answers for the TTL, so short TTLs or global load balancers are needed.

**6.** Two nodes both believe they are primary and accept writes, so data diverges. Prevented by fencing.

**7.** Synchronous replication across zones, a consensus-based database or a ledger with quorum writes across regions, idempotent operations, fencing, and reconciliation with the payment provider as a final safety net.

**8.** Immutable (object lock / WORM) backups in a separate account with separate credentials, retention long enough to notice, and tested restores.

**9.** Start with restores into isolated environments, then fail over non-critical services, then critical ones in quiet hours with a rollback plan, measuring each step.

</details>
