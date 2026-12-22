# Operating Workers — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a graceful shutdown?
2. What is the difference between SIGTERM and SIGKILL?
3. Which metrics do you watch for a queue?

## Intermediate

4. How do you calculate the number of workers needed?
5. How do you change the payload of a job without downtime?
6. Why is CPU load a poor signal for scaling workers?

## Advanced

7. A queue has a backlog of several hours. How do you proceed?
8. How do you find out that workers are running but do nothing?
9. How do you make deploys safe while jobs of several hours are running?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The process takes no new work, finishes or hands back the current work, closes connections, and ends by itself.

**2.** SIGTERM is a request that the process can react to. SIGKILL ends it immediately, without a last word.

**3.** Age of the oldest job, arrival and throughput, duration per type, share of retries, dead letters, busy workers.

**4.** Arrival rate × duration gives the busy ones. Divided by the desired load, about 70%, gives the number. Then check against the database's limits.

**5.** Workers first learn both versions, then producers send the new one, and the old one is removed when no such job is left anywhere.

**6.** I/O workers wait most of the time. They can be completely busy at 5% CPU. Age and time to clear say more.

**7.** Find the cause, throw away what is worthless, separate the backlog from new jobs, then add capacity as far as the database and partners allow.

**8.** With a test job that runs through the whole chain every minute, and with a health check that depends on the last successful query.

**9.** Checkpoints between batches, releasing the job on SIGTERM, and a checkpoint format that both versions understand. Then the new version continues after seconds.

</details>
