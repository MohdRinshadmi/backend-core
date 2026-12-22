# Topic 07 — Priorities and Fairness

> One queue, one big customer, and everybody waits. Who goes next is a decision, not a detail.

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
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

The **checkouts in a supermarket**.

Somebody with three full trolleys is in front of you, and you have one bottle of milk. First come, first served is *just*, but does not feel like it (**one big customer**).

The express checkout for "up to 10 items" helps (**separate pools**). Letting each person put ten items on the belt and then go to the back would be another way (**in turn**).

An express checkout for members only, who always go first, works until there are many members. Then the others never get their turn (**starvation**). Unless somebody says: "You have been waiting for 20 minutes, you are next" (**ageing**).

## The big customer

One customer imports 1,000 rows, and each becomes a job. One second later, 20 small customers want one job each. Four workers, one second per job. From the script:

| Strategy | Small customers wait | Big customer is done after |
|---|---|---|
| First come, first served | up to **249 s** | 250 s |
| Customers in turn | 0 s | 255 s |
| At most 2 at once per customer | 0 s | **500 s** |

Taking customers **in turn** costs the big one five seconds, and saves the others four minutes. A fixed limit is simpler, but leaves workers idle: at night, only two of four work for the big customer.

This is called the **noisy neighbour** problem. It occurs in every system with several customers, and nearly always goes unnoticed until the first really large one signs up.

## Customers in turn

Choose the customer who was served longest ago, and take their oldest job.

```sql
-- a row per customer with open work
SELECT tenant_id FROM tenant_queue
WHERE ready > 0 ORDER BY last_served_at LIMIT 1 FOR UPDATE SKIP LOCKED;
-- then: the oldest job of this customer, and last_served_at = clock_timestamp()
```

Simpler approximations, which often suffice:

- **Limit per customer**, together with first come first served.
- **Two lanes**: if a customer already has more than 100 open jobs, the rest goes to the slow lane `bulk`, with its own workers.
- **Shuffle sharding**: ten queues, and each customer is assigned two of them. A big customer blocks only those.

Ready-made: groups in BullMQ Pro, `MessageGroupId` in SQS (fair queues).

## Priorities

Not everything is equally urgent: a password reset before the newsletter. Priorities have two traps.

**Starvation.** With strict priority, unimportant jobs only run when there is nothing important. If the important ones fill the workers, the others wait for ever. In the script: 3,600 s, exactly until the rush is over. With **ageing**, a job becomes one level more important with each minute of waiting, and gets its turn after 540 s.

**Inflation.** Within a year, everything has priority 1, because every team finds its own job important.

It is clearer to ask: **how long may it wait?** Then name the queues after that:

| Queue | May wait | Examples |
|---|---|---|
| `within-10s` | 10 s | Password reset, login code |
| `within-5min` | 5 min | Confirmation mail, thumbnail |
| `within-1h` | 1 h | Search index, export |
| `within-1d` | 1 day | Clean-up, statistics |

Every queue has an alarm at precisely its promise. Then it is measurable whether you keep it, and nobody argues about numbers.

## Long and short jobs

Eight videos of 10 minutes are waiting in front of 300 mails of one second. All four workers take a video, and a mail waits **20 minutes**. Priorities do not help either: a running video is not interrupted.

Solution: **separate pools**. Three workers for videos, one for mails. Then no mail waits, and videos take 30 instead of 20 minutes. That is the price: a reserved worker is sometimes idle.

A middle way: workers of the mail pool *only* do mails, and those of the video pool help with mails if they have nothing to do.

## How many at once?

Concurrency depends on what the job waits for:

| Work | Concurrency per process |
|---|---|
| Waiting for others (HTTP, mail) | 20–100 |
| Database | As many as the pool has connections, or fewer |
| CPU (video, PDF) | 1 per core, in threads or processes of their own |
| A lot of memory | Free memory / need per job |

More concurrency does not help once something else is the limit. With 100 ms per job and 20 database connections, the end is at 200 jobs per second. Concurrency 100 only means that 80 wait for a connection.

## Limits of partners

"At most 100 calls per minute" applies to **all** your workers together. So the counter has to be in one shared place, for instance as a token bucket in Redis (Module 07, Topic 08). If the limit is reached, put the job back *without* counting an attempt (Topic 04), and release the worker. A worker that sleeps until it may continue blocks everybody else.

## In production

- Measure the waiting time **per customer and per queue**. An average over everything hides exactly this problem.
- Add jobs for imports in portions, rather than 100,000 at once.
- Show big customers their place: "8,400 jobs in front of it, about 20 minutes".
- Begin with two or three queues. Twenty queues with five workers each are twenty pools that are mostly idle.

## Common mistakes

- One queue for everything, called `default`.
- Priority numbers without a promise behind them.
- Separate queues but the same workers with strict order. Then starvation returns.
- A limit per worker instead of in total, which grows with each new process.

## Advantages and disadvantages

**Advantages**

- One customer or one type of job cannot hold up all the others.
- Urgent things are fast, even under load.
- Every queue has a promise that can be measured.

**Disadvantages**

- Reserved workers are sometimes idle.
- Fairness needs state per customer, and more complicated claiming.
- More queues mean more to watch.

## When to use it, and when not

**Use it when**

- Several customers share your workers.
- Jobs differ greatly in urgency or duration.

**Avoid it when**

- The queue is nearly always empty. Then everybody goes first anyway.
- Too few workers for the total load. Order does not create capacity.

## Interview questions

**A customer adds 100,000 jobs, and all the others wait. What do you do?** Immediately: move their jobs to a slow lane. In the long run: serve customers in turn or limit them, and measure the waiting time per customer.

**What is starvation?** Work with low priority never gets its turn, because there is always something more important. Ageing or reserved workers help.

## Exercises

1. Five workers, strict priorities. Important jobs arrive at 5 per second and take 1 s. When does the first unimportant one run?
2. Why does a high priority not help a mail if all workers are busy with videos?

<details><summary>Answers</summary>

1. Never, as long as that goes on. Important jobs need all five workers.
2. Priority decides who is taken next, not who is interrupted. It has to wait until a video is finished.
</details>

## Summary

First come, first served lets one customer hold up all the others. Serve customers in turn, limit them, or move bulk work to a lane of its own. Use promises about waiting time rather than priority numbers, with an alarm for each. Separate long jobs from short ones. Set concurrency by what the job waits for, and keep limits of partners in one shared place. Measure waiting time per customer.

## Quiz

1. What is a noisy neighbour?
2. What does ageing prevent?
3. Why do long and short jobs need separate workers?
4. What limits concurrency in database jobs?
5. Why is a fixed limit per customer not ideal?

<details><summary>Quiz answers</summary>

1. A customer whose load slows down all the others.
2. Starvation. Waiting makes jobs more important.
3. Long ones occupy all workers, and are not interrupted.
4. The number of connections in the pool.
5. Workers stay idle, although this customer still has work.

</details>

## Runnable code

- [code/fairness.ts](code/fairness.ts): First come first served, customers in turn, limits per customer, priorities with ageing, and separate pools, all compared in a simulation

---

← [Scheduling and Cron](../06-scheduling-and-cron/) · [Workflows](../08-workflows/) →
