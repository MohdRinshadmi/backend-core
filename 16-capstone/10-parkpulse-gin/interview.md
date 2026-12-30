# ParkPulse — Interview Guide

> "What happens when more arrives than you can handle?" Many candidates answer "we scale". You can answer with a number, a status code and a graph.

## The project in two minutes

Say it in your own words, with your own numbers:

> "ParkPulse shows free parking spots in real time and lets drivers hold one for 15 minutes. It is written in Go with PostgreSQL behind it, and nothing else.
>
> 20,000 sensors report once a minute. That is only 333 readings per second. The hard case is a network that comes back after an hour. So I designed for 5,000 per second, and for saying no above that. A batch goes into a bounded queue, and a few workers put many batches into one transaction. The gateway gets its `200` only after the commit. If the queue is full, it gets `429` at once and tries again. In my test with 25,000 per second, memory stayed at … MB.
>
> The readings are partitioned by day. Dropping a day takes … milliseconds. Deleting the same rows took … minutes.
>
> The live numbers are in the memory of each instance. PostgreSQL tells all instances which garage has changed, in the same transaction. So a search needs no query, and takes … milliseconds.
>
> A hold ends exactly on time, also if the clean-up job is dead, because an old hold means nothing to whoever comes next. And if a client leaves, its query is cancelled down to the database.
>
> One core saves about … readings per second. At three times the traffic, … is full first."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| `200` after the commit | `202` when it is in memory | About 20 ms more for each batch. In return, a crash loses nothing that was confirmed |
| `429` when the queue is full | A longer queue | Gateways must repeat. In return, memory and waiting time have a limit |
| Batches from many requests in one transaction | One transaction each | A more difficult error path. In return, … times fewer commits |
| `unnest` with `ON CONFLICT` | `COPY` | Slower for very large batches. In return, one step, and known readings are no problem |
| PostgreSQL with partitions | A database for time series | More bytes for each row, and I write the job for partitions myself. In return, one system, and readings and holds change in one transaction |
| Numbers in memory of each instance | Redis | Each instance has its own copy, up to a second old. In return, no network, and one system less |
| `NOTIFY`, plus loading everything once a minute | Only `NOTIFY` | Some work for nothing. In return, a lost message repairs itself |
| Picking the spot in the database | Picking it from memory | One more query. In return, no promise that is not true |
| Old holds are ignored by the reader | A job that is always on time | A condition in some queries. In return, no bug at 03:00 because a job hangs |
| A distroless image | Alpine | No shell for looking into it. In return, … MB, and almost nothing that can have a hole |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. Why do you use a pool of workers, if goroutines are so cheap?
2. What is backpressure?
3. What does a `context.Context` do in Go?

**Intermediate**

4. How do fifty drivers get three spots without a mistake, and without all of them waiting?
5. Why partitions, and not simply `DELETE` with an index?
6. A reading arrives late. What do you do with it?
7. Describe what happens after SIGTERM.

**Advanced**

8. Ten gateways share a transaction. One of them closes its connection. What happens to the other nine?
9. Your numbers are in memory on several instances. How can they be wrong, and for how long?
10. The traffic grows by ten. What breaks first, and what do you do?

<details>
<summary><strong>Answers</strong></summary>

**1.** Goroutines are cheap, and what they use is not. Each one would need a connection to the database, and I have 20. With 1,000 goroutines, 980 of them wait, and each one holds its batch in memory. More transactions at the same time also do not make PostgreSQL faster after a certain point. I measured it: the curve became flat at … workers. So the pool is a limit for work, and not a way to save goroutines.

**2.** The slow part tells the fast part to slow down. Without it, everything that does not fit is stored somewhere, mostly in memory, until this place is full. My queue has a fixed length. If it is full, the gateway gets `429` with `Retry-After`, and it has its own memory for some hours. So the pressure goes back to the place that can handle it.

**3.** It carries an end through all calls: a deadline, or "nobody needs this any more". It does not stop anything by itself. Each function must look at it, as pgx, `net/http` and my own `select` statements do. It is the first parameter, and is never stored in a struct. It can also carry values. I use this only for the request ID and the logger.

**4.** The database decides. There is a unique index for "one held row for each spot". To pick a spot, a transaction locks a free row and skips rows that others have locked, so drivers do not wait for each other. But a worker that saves readings also locks rows for a moment. If the first try finds nothing, I look again and wait for the locks. Only then I say that the garage is full. Without this second look, some drivers would hear "full" in a garage with free spots. I found this with a test under load.

**5.** Deleting 29 million rows writes 29 million entries into the log of the database, leaves dead rows that vacuum has to clean, and the file does not get smaller. Dropping a partition removes a file. The second advantage is for reading: a question about yesterday touches one partition and its small index. The price is that I must create partitions in time, that the key must contain the date, and that a query without a date looks at all of them.

**6.** It has two uses. For the history, it is saved in the partition of its own time, up to 7 days back. For the live number, it only counts if its time is newer than the one that I have. The clock of the sensor decides, and not the order of arrival. Clocks can be wrong, so I refuse what is more than 60 seconds in the future. Otherwise, one sensor with a wrong year would block its spot for a year.

**7.** Readiness turns to 503, and everything else works for some seconds, because the load balancer needs time to notice. Then I wake up the clients that wait for a change, and answer them. Then the server takes no new connections and finishes the open requests. When no handler is left, I close the queue. The workers save what is in it. Then the jobs and the pool. The order follows the data: whoever writes into something must end before it is closed.

**8.** Nothing. The transaction has a context of its own, with its own deadline, and belongs to no request. The readings of the one who left are saved, too. It will send them again, and hear that all are duplicates. If I had used the context of the first request, one bad network would have cancelled nine others. The channel for the answer has space for one, so the worker never waits for somebody who is gone.

**9.** In three ways. The message is on its way: some milliseconds. The connection that listens was cut: until it is back, and then I load everything again. Or I have a bug: at most one minute, because then I load everything anyway. Each answer contains `as_of`, so a client can see the age. And I never use these numbers for a promise. A reservation always looks into the table.

**10.** Normal traffic would be 3,300 readings per second, which I can take today. The bad hour would be 50,000 per second, and I would refuse most of it, so the backlog takes longer. The real problem is the disk: … GB per day become … GB. First, I would ask whether we need every sign of life for 30 days, or only changes and a number per hour. This saves more than any machine. Then COPY and larger batches. Then a database for each region, because garages have nothing to do with each other. The garage is a natural key for this.

</details>

## Be ready to show

- The graph of memory and `429` during the overload
- `EXPLAIN` with 1 of 38 partitions
- `docker stop` during a load, and the script that proves that nothing is lost
- The profile of the ingestion, and what you changed

---

← [Rubric](rubric.md) · [Project brief](README.md) →
