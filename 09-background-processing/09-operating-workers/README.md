# Topic 09 — Operating Workers

> Nobody sees a worker. So it has to say by itself how it is, and leave politely when it is asked to.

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

**The night shift in a bakery.**

When the shift ends, nobody drops the dough (**killed**). You take no new tray, finish the one in the oven, and go (**graceful shutdown**). If it would take another hour, you put a note on it, and the next shift takes over (**handing back**).

On the day the recipe changes, dough from the old one is still lying there. The new shift must be able to deal with both (**payload versions**).

And the boss sleeps at night. They do not need a report on every loaf, but a call if the first customers would find empty shelves (**age of the oldest job**).

## Stopping properly

A worker is stopped with every deploy, so perhaps ten times a day. The platform sends **SIGTERM**, waits (30 s by default in Kubernetes, 10 s in Docker), and then kills with SIGKILL.

```ts
process.on("SIGTERM", async () => {
  stopping = true;                        // 1. take nothing new
  const finished = await Promise.race([allRunning(), sleep(GRACE_MS, false)]); // 2. the current ones may finish
  if (finished === false) await handBackRunningJobs();   // 3. out of time: set them to "ready" again
  process.exit(0);
});
```

From the script, with a worker that is stopped during job 1:

| | Job 1 |
|---|---|
| Killed at once | `running`: stuck until the lease ends |
| Asked, short job | `done` |
| Asked, job too long for the deadline | `ready`: another worker takes it at once |

Choose the deadlines so that they fit together: **own deadline < the platform's deadline**. With `terminationGracePeriodSeconds: 60`, for example, 50 s for yourself. Long jobs save a checkpoint instead (Topic 05).

Does the signal arrive at all? If the container starts with `npm start`, or a shell is in between, it can get lost. Start `node` directly: `CMD ["node", "dist/worker.js"]`.

A clean shutdown saves time, but does not replace leases. A power cut sends no SIGTERM.

## Deploys: old jobs meet new code

During a deploy, old and new versions run side by side. And delayed jobs from three weeks ago still have the payload of that time.

| | Job v1 | Job v2 |
|---|---|---|
| **Old worker** | works | does not know it: **put back**, no error |
| **New worker** | has to be able to do it still | works |

So change payloads in steps, as with a database migration (Module 04, Topic 09):

1. Deploy workers that understand **both** versions.
2. Only then let the producers send v2.
3. Remove v1 when none is left: ready, delayed *and* in the dead-letter queue.

The same applies to the **name of a type**. Renaming `mail.confirm` is a new type plus an old one that must live on for a while.

## What to measure

| Number | Why |
|---|---|
| **Age of the oldest ready job**, per queue | Are we keeping our promise? The most important one |
| Duration p50, p95 per type | What has become slower? |
| Jobs added and done per second | Is the queue growing? |
| Share with more than one attempt | First sign of trouble |
| Dead letters | Needs a person |
| Busy workers / all workers | Is there anything in reserve? |

The **length** of the queue alone says little. 10,000 jobs can be 5 seconds or 5 hours of work.

Raise an alarm on age and on dead letters. A busy worker is not an alarm. That is what it is there for.

**A test job** every minute, which goes through the whole queue and reports back, finds what numbers do not: workers that are running but take nothing.

## How many workers?

Little's Law (Module 07, Topic 01): **jobs at once = arrival rate × duration**.

50 jobs per second of 0.8 s each keep 40 busy. From the script:

| Workers | Busy | Backlog after 1 h | Time to clear 10,000 waiting jobs |
|---|---|---|---|
| 38 | 100% | 9,000 | never |
| 40 | 100% | 0 | **never** |
| 50 | 80% | 0 | 13 min |
| 60 | 67% | 0 | 7 min |

"Exactly enough" is not enough, as you never catch up after an outage. Ask: **how quickly do we want to have cleared an hour's backlog?** That gives the reserve.

A worker here means a *slot*. 50 slots are 5 processes with concurrency 10.

## Scaling automatically

CPU is an unsuitable signal, since workers that wait for HTTP have 5% CPU and are nevertheless full. Scale by the **estimated time to clear** (length × duration / workers) or by age. KEDA does this for Kubernetes.

Set an upper limit. 200 workers with 10 connections each bring down the database, and then everything stands still (Module 04, Topic 08).

And scaling down is a shutdown. If it is not graceful, the autoscaler kills jobs all day.

## When the queue is full

10 million jobs, and the normal pace would need two days. In this order:

1. **Why?** If a partner is slow, more workers only make it worse.
2. **Throw away what is worthless now.** "Your order is being prepared" from yesterday.
3. **New before old?** Put the backlog in a queue of its own, so that new jobs run normally at once.
4. Only then add workers, up to the limit of the database.

## In production

- Give workers a health check that means something: "asked the queue successfully less than 60 s ago". Not only "the process exists".
- Restart a worker after a thousand jobs or at a memory limit if a library leaks. Find the leak all the same.
- Log start and end of every job with ID, type, attempt, duration and trace ID.
- A switch per job type to pause it without a deploy. You need it at 3 a.m.

## Common mistakes

- No SIGTERM handler. With each deploy, jobs hang until their lease expires.
- Changing payloads and producers in the same deploy.
- An alarm on the length of the queue, which goes off each night during the import, and is then ignored.
- Unhandled errors in an event handler end the whole process, and take all running jobs with it.

## Advantages and disadvantages

**Advantages**

- Deploys at any time, without lost or delayed jobs.
- Problems are visible before customers report them.
- Capacity is calculated and not guessed.

**Disadvantages**

- Shutdown, versions and measuring are work that no feature shows.
- Reserve capacity costs money.

## When to use it, and when not

**Use it when**

- As soon as a job matters to somebody.

**Avoid it when**

- Autoscaling with a small, even load. Two fixed workers are simpler and more reliable.

## Interview questions

**What happens to running jobs in a deploy?** On SIGTERM, the worker takes nothing new, finishes what it can within the deadline, and hands the rest back. Whatever is killed in spite of this comes back through its lease.

**Which number do you watch first?** The age of the oldest ready job per queue. It says directly whether somebody is waiting too long, independent of the number and duration of the jobs.

## Exercises

1. 120 jobs per minute arrive, each takes 5 s. How many slots are busy, and how many would you plan?
2. Why is `terminationGracePeriodSeconds: 30` a problem with an own deadline of 60 s?

<details><summary>Answers</summary>

1. 2 per second × 5 s = 10 busy. I would plan about 13–15.
2. After 30 s, the platform kills the process, before it hands back its jobs. They hang until the lease ends.
</details>

## Summary

Stop workers in three steps: nothing new, finish the current jobs, hand back the rest before the platform kills them. Introduce new payload versions in the workers first, then in the producers. Watch the age of the oldest job, the share of repeated attempts and the dead letters. Calculate the number of workers from arrival rate × duration, plus a reserve for catching up. And limit it by what the database can stand.

## Quiz

1. What are the three steps after SIGTERM?
2. Who must know a new payload version first, producer or worker?
3. Why is the length of the queue a poor alarm?
4. How many slots do 10 jobs per second of 2 s need, at least?
5. Why is CPU a poor signal for autoscaling here?

<details><summary>Quiz answers</summary>

1. Take nothing new, let current jobs finish, hand back the rest.
2. The worker.
3. It says nothing about how long somebody has to wait.
4. 20 are busy all the time, so more than 20.
5. Workers often wait for others, and have hardly any CPU load although they are full.

</details>

## Runnable code

- [code/worker.ts](code/worker.ts): A real worker process stopped in three ways, old and new payloads during a deploy, and how many workers you need

---

← [Workflows](../08-workflows/) · [Module index](../) →
