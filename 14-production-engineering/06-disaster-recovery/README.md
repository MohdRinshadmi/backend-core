# Topic 06 — Disaster Recovery

> A disaster recovery plan is a set of promises: how much data you may lose, and how long you may be down, when a whole region disappears. A plan that has never been rehearsed is not a plan. It is a document.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A hospital's backup generator.**

The generator only matters on the night the city's power fails. Hospitals test theirs every month, under load, because the night it is needed is the worst possible night to find out it does not start. They also decide in advance which rooms get power first.

## Scope

Module 04, Topic 11 covers backups, RPO and RTO for one database, and testing restores. This topic is about losing **much more**: a whole region, an account, a provider, or your data to ransomware or a bad script. It covers strategies, replication, failover, and rehearsal.

The two promises, agreed with the business per system:

- **RPO** (recovery point objective): how much data, measured in time, may be lost.
- **RTO** (recovery time objective): how long until the service works again.

Not every system needs the same. Payments may need RPO near zero and RTO of minutes; an analytics dashboard can lose a day and wait a day.

## What disasters look like

| Disaster | Example | What protects you |
|---|---|---|
| Zone failure | Power or cooling in one data centre | Multi-zone deployment (Topic 05's headroom) |
| Region failure | Regional network or control plane outage | A second region |
| Account or provider loss | Compromised credentials, a billing lock, a provider-wide failure | Backups in another account, sometimes another provider |
| Logical corruption | A bad migration, a script that deletes the wrong rows, ransomware | Point-in-time recovery, **immutable** backups, delayed replicas |

Replication protects against the first two. It **does not** protect against corruption: a `DELETE` replicates in milliseconds. Only backups (ideally immutable, in a separate account) and point-in-time recovery do.

## RPO: what asynchronous replication loses

Cross-region replication is usually asynchronous: the primary commits, then sends the change. Whatever has not arrived when the region dies is lost.

From the script: 500 writes per second, a replica that is usually 0.2 s behind, but 5 to 60 s behind during load peaks (5% of the time). The primary region disappears at a random moment, 10,000 trials:

| Committed writes lost | |
|---|---|
| Median | 103 |
| p95 | 150 |
| **p99** | **24,213** |
| Worst | 29,971 |

The typical lag is tiny, but disasters do not wait for a typical moment. Your RPO is set by **the lag at its worst**, so monitor replication lag and alert on it (Module 12). A synchronous replica loses nothing, but every commit waits for a cross-region round trip (often 30 to 100 ms), and if the replica is unreachable, writes stop. A common compromise: synchronous to another zone, asynchronous to another region.

## RTO: the four strategies

From the script, a 2 TB database, the primary region is lost:

| Strategy | What runs in the second region | Time to recover | Cost |
|---|---|---|---|
| Backup and restore | Nothing, backups copied there | **19 h 9 min** (16 h of it restoring 2 TB) | Lowest |
| Pilot light | Replicated data, servers off | 50 min | Low |
| Warm standby | Replicated data, a small copy running | 40 min | Medium |
| Active-active | Both regions serve traffic all the time | **3 min** | Highest, and hard |

Note what dominates each:

- **Backup and restore**: data size. Restore speed, not backup speed, decides RTO.
- **Pilot light and warm standby**: the 20 minutes to **detect and decide**. Someone must be sure it is a regional failure and not a blip, and failing over has its own risk.
- **Active-active**: nothing to switch, but writes in two regions need conflict handling (Module 04, Topic 07) or a single writer per piece of data.

Infrastructure as code (Module 11, Topic 10) makes the infrastructure part of recovery fast and repeatable. Without it, "provision infrastructure" is days of clicking.

## DNS and clients

Failover usually ends with DNS pointing to the other region. Clients cache DNS answers for the TTL, and some ignore it. From the script, 10,000 clients, 3% of which cache for 6 hours regardless of TTL:

| TTL | Still on the dead region after 1 min | 10 min | 30 min | 2 h |
|---|---|---|---|---|
| 60 min | 98% | 84% | 52% | 2.1% |
| 1 min | 3% | 3% | 2% | 1.7% |

- Use short TTLs (30 to 60 s) on names you may fail over.
- Some clients still hold on: long-lived connections, connection pools, old resolvers. Closing connections in the old region (if it is reachable) and client-side retry to the other region help.
- Global load balancers or anycast (AWS Global Accelerator, Cloudflare, GCP global load balancing) switch without waiting for DNS caches.

## Split brain and fencing

Automatic failover has a classic trap: the old primary is cut off from the failover monitor, but **not** from all clients. The monitor promotes the replica. Now two primaries accept writes.

From the script, both take writes for 60 s, to the same 1,000 accounts:

| | Result |
|---|---|
| No fencing | **159 accounts** changed on both sides: two histories to reconcile by hand |
| Fencing by epoch | 0 conflicts. 348 writes from the old primary rejected; its clients retry elsewhere |

**Fencing**: each promotion increments an epoch (a term, a generation number), recorded in a place both must consult: the storage layer, a consensus service (etcd, ZooKeeper), or a lease. Writes with an old epoch are refused. Other forms: STONITH ("shoot the other node in the head": power it off), or the old primary demotes itself when it loses its lease. Managed databases and tools like Patroni do this for you; homemade failover scripts usually do not.

## Rehearse

A DR plan is only as good as its last test:

- **Restore tests**: restore production backups regularly and check the data (Module 04, Topic 11).
- **Failover drills**: actually fail over a non-critical service, then a critical one, on a schedule. Measure real RTO and RPO.
- **Game days** (Topic 07): practise the human part: who decides, who does what, with which runbook.
- Keep the **runbook** short, current and usable when the primary region (and the wiki in it) is gone.

Watch for dependencies that only exist in the primary region: the secret manager, the container registry, the CI system, the identity provider, the status page.

## In production

- RPO and RTO are agreed per system and written down.
- Replication lag is monitored, with alerts well below the RPO.
- Backups are copied to another account and region, and are immutable for a retention period.
- The DR strategy matches the RTO: nobody pays for active-active when a day is acceptable, and nobody claims minutes on backup and restore.
- Failover uses fencing. DNS TTLs are short on failover names.
- Failovers are rehearsed regularly, and the measured times are compared with the promises.

## Common mistakes

- Replication counted as a backup.
- Typical replication lag mistaken for RPO.
- Backup speed measured, restore speed never.
- Failover scripts without fencing.
- A one-hour DNS TTL on the failover name.
- The DR region depends on the primary region (secrets, images, identity).
- A plan that has never been run.

## Advantages and disadvantages

**Advantages**

- A regional disaster becomes an inconvenience with known costs.
- Protection against corruption and ransomware, not only hardware.

**Disadvantages**

- Standby capacity and cross-region data transfer cost money.
- Active-active is complex: data conflicts, consistency, testing.
- Drills take time and carry some risk.

## When to use it, and when not

**Use it when**

- Always: backups in another account and region, tested restores, written RPO and RTO.
- A second region when the business cannot accept being down for the duration of a regional outage.

**Avoid it when**

- Active-active for systems that can wait an hour: warm standby or pilot light is cheaper and simpler.

## Interview questions

**Why is replication not a backup?** Replication copies every change, including the mistakes: a `DROP TABLE` or ransomware encryption reaches the replica within seconds. Backups and point-in-time recovery let you go back to before the mistake.

**What is split brain, and how do you prevent it?** After a failover, the old primary is still running and some clients can still reach it, so two nodes accept writes and their data diverges. Fencing prevents it: each promotion gets a higher epoch, and storage or a lock service refuses writes from a node with an old epoch, or the old node is powered off.

## Exercises

1. Your replica is usually 100 ms behind. Can you promise an RPO of one second?
2. What dominates the RTO of a warm standby?

<details><summary>Answers</summary>

1. Not from the typical lag. Look at the worst lag (p99.9 and maximum) under peak load, alert when it approaches one second, or use synchronous replication.
2. Detecting the failure and deciding to fail over, not the technical steps.
</details>

## Summary

Disaster recovery covers losing a zone, a region, an account, or your data to corruption. Replication helps against the first two, never against corruption: use immutable backups in another account. Asynchronous replication's RPO is its worst lag: the median failure lost 103 writes, the p99 failure 24,213. The four strategies trade cost for RTO, from 19 hours (restore 2 TB) to 3 minutes (active-active), and detection and decision often dominate. DNS caches kept 84% of clients on the dead region 10 minutes after a switch with a one-hour TTL. Fencing by epoch turned 159 conflicting accounts into none. Rehearse, and measure.

## Quiz

1. What do RPO and RTO mean?
2. What protects against a bad `DELETE`?
3. Name the four DR strategies from cheapest to fastest.
4. Why use short DNS TTLs on failover names?
5. What is fencing?

<details><summary>Quiz answers</summary>

1. RPO: the maximum data loss, in time. RTO: the maximum time until service is restored.
2. Point-in-time recovery and backups, not replication.
3. Backup and restore, pilot light, warm standby, active-active.
4. Clients cache answers for the TTL, so a long TTL keeps them on the dead region.
5. Making sure an old primary can no longer write after a new one is promoted: epochs checked by storage, leases, or powering it off.

</details>

## Runnable code

- [code/dr.ts](code/dr.ts): Writes lost with an asynchronous replica, recovery time for four strategies, DNS TTLs after a switch, and a split brain with and without fencing

---

← [Capacity Planning](../05-capacity-planning/) · [Chaos Engineering](../07-chaos-engineering/) →
