# Module 14 — Production Engineering

How to run a service once it is live, so that changes, failures and growth do not become outages: configuration that cannot be wrong without anyone noticing, features released separately from deploys, instances that start safely, failures that stay small, capacity that is there before it is needed, regions that can be lost, weaknesses found on purpose, and incidents handled calmly. In each step, the easy default works until the first bad day: the typo silently sets a 30 s timeout, the flag service takes checkout down with it, the deploy runs out of database connections, and the team debugs for an hour before trying a rollback.

**Before you start:** Module 07, Topics 05 and 08 to 11 (scaling, rate limiting, timeouts and retries, circuit breakers, load shedding), Module 04, Topics 10 and 11 (replication, backups), Module 08, Topic 11 (secrets), Module 11, Topics 05, 06 and 09 (probes, autoscaling, continuous delivery), and Module 12, Topic 09 (SLOs and alerting). They are assumed here.

**By the end you can:** validate configuration at startup and reload it safely, roll features out with stable bucketing and kill switches, size connection pools for rollouts and warm instances up before they take traffic, limit how far a bad change or a bad customer can reach with waves, cells and shuffle sharding, measure capacity and plan headroom and lead times, choose a disaster recovery strategy from RPO and RTO and fail over without a split brain, run chaos experiments with abort conditions, and lead an incident from the first page to a blameless postmortem.

Topics 01 to 03 are about running one service well (configuration, flags, startup). Topics 04 to 06 are about designing for failure and growth (blast radius, capacity, disaster recovery). Topics 07 and 08 are about people and practice (experiments and incidents). Do Topic 01 before 02. The others can be read in any order, but Topic 08 is best last.

The scripts need no cloud account, flag service or chaos tool. They rebuild the essential rules in small: a configuration schema, hash bucketing, connection budgets, shuffle sharding, queueing, replication lag, fencing tokens, fault injection and incident timelines. Real HTTP servers are used where timing matters: readiness, cold caches, load tests and chaos experiments.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Configuration](01-configuration/) | yes |
| 02 | [Feature Flags](02-feature-flags/) | yes |
| 03 | [Startup and Warm-up](03-startup-and-warm-up/) | yes |
| 04 | [Blast Radius](04-blast-radius/) | yes |
| 05 | [Capacity Planning](05-capacity-planning/) | yes |
| 06 | [Disaster Recovery](06-disaster-recovery/) | yes |
| 07 | [Chaos Engineering](07-chaos-engineering/) | yes |
| 08 | [Incident Response](08-incident-response/) | yes |

← [Course index](../README.md)
