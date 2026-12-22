# Module 09 — Background Processing

Much of what a backend does, nobody waits for: mails, reports, imports, clean-up. This module covers how to do that work reliably, although processes die, partners fail and two servers want to do the same thing at the same moment.

**Before you start:** Module 04, Topics 05 and 06 (transactions and locking), and Module 06, Topics 05 and 08 (message queues and outbox). They explain how messages are delivered. Here it is about the work itself.

**By the end you can:** move slow work out of requests without losing any of it, build and judge a job queue in Postgres or with BullMQ, plan retries from the length of an outage, write long jobs that can be interrupted, schedule jobs correctly across time zones and servers, and deploy workers at any time.

The scripts need neither Redis nor Postgres. SQLite and small simulations stand in for them, with real processes and threads where it matters. The rules they show are the same.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Background Jobs](01-background-jobs/) | yes |
| 02 | [A Job Queue in Your Database](02-database-job-queue/) | yes |
| 03 | [BullMQ](03-bullmq/) | yes |
| 04 | [Retries and Dead Letters](04-retries-and-dead-letters/) | yes |
| 05 | [Long Jobs](05-long-jobs/) | yes |
| 06 | [Scheduling and Cron](06-scheduling-and-cron/) | yes |
| 07 | [Priorities and Fairness](07-priorities-and-fairness/) | yes |
| 08 | [Workflows](08-workflows/) | yes |
| 09 | [Operating Workers](09-operating-workers/) | yes |

← [Course index](../README.md)
