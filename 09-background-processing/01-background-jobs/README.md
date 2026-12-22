# Topic 01 — Background Jobs

> The customer waits for the answer, not for everything that follows from it.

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

**Dropping off a coat at the dry cleaner's.**

You hand it over, get a **ticket with a number**, and leave. Nobody expects you to stand at the counter until the coat is clean (**work in the request**).

The ticket also exists as a second copy on the coat. If the assistant goes home, the next one still knows what to do (**stored job**). An assistant who only *remembers* your coat is fine until they are ill (**fire and forget**).

With the number you can ask: "Is it ready yet?" (**job status**). And if the stain does not come out the first time, they try again, without calling you in (**retry**).

## The problem

An order is saved in 5 ms. Then come a confirmation mail (400 ms), an invoice as PDF (2 s) and a call to the warehouse (1 s, sometimes down). Three ways to deal with it:

| | Customer waits | Mail provider is down | Process dies |
|---|---|---|---|
| **In the request** | 3.4 s | Error, although the order exists | Customer sees an error |
| **Fire and forget** | 5 ms | Mail is lost, an error in the log at best | **All unfinished work is lost** |
| **Stored job** | 6 ms | Job is tried again later | Job is still in the table |

The script shows the last two rows with a real process. It answers five orders and is then killed:

```
fire and forget   orders 5   mails 0
stored as a job   orders 5   mails 5
```

A process dies more often than you think: with each deploy, each scaling down, each crash.

## How a job works

```
request ──► save order + save job ──► 202 or 201, at once
                       │
                  [ jobs ] ◄── worker takes a job, does it, marks it done
```

1. The request stores a row: **type**, **payload**, state `ready`.
2. A **worker**, usually a separate process, looks for ready jobs.
3. It runs the **handler** for the type.
4. Success: `done`. Failure: again later (Topic 04).

A queue from Module 06 is the transport. This module is about everything around it: handlers, retries, schedules, long jobs, and running workers.

## What belongs in a job?

Ask: **does the customer need the result in order to continue?**

| Stays in the request | Goes into a job |
|---|---|
| Check the input and the stock | Mails, push messages, webhooks |
| Save the order | Thumbnails, PDFs, exports |
| Charge the card, if the page shows the result | Updating the search index |
| | Calls to slow or unreliable partners |

A job for something that takes 2 ms and cannot fail only makes the system harder to understand.

## A good job

```ts
{ type: "invoice.create", payload: { v: 1, orderId: 42 } }
```

- **Small**: IDs instead of whole objects. The worker then reads the current state.
- **Self-contained**: no reference to memory, the request or the logged-in user. Write `userId` and language into it.
- **One task**: "send the mail" and "create the PDF" are two jobs. Otherwise an error in the second repeats the first.
- **Repeatable**: every job can run twice (Module 06, Topic 08).
- **With a version** (`v`), because old jobs meet new code (Topic 09).

Never put passwords, tokens or card numbers in a payload. It is stored, logged and shown in dashboards.

## Telling the client

Answer `202 Accepted` with a place to ask:

```http
HTTP/1.1 202 Accepted
Location: /jobs/7f3c
```

`GET /jobs/7f3c` then returns `ready`, `running`, `done` with a link to the result, or `failed` with a reason people can understand. Use an unguessable ID and check who is asking. For a live view, use SSE (Module 03, Topic 09). For very long jobs, send a mail.

If the job is only a side effect, such as a confirmation mail, the answer stays `201`. The order *is* created.

## Where do workers run?

- **In the web process**: fine for a start. But a job that needs a lot of CPU slows down every request (Module 07, Topic 02).
- **In their own process, same code base**: the usual way. `node dist/web.js` and `node dist/worker.js`, scaled and restarted separately.

## In production

- `setImmediate`, an unawaited promise or an array in memory is no queue. Some platforms freeze the process right after the answer.
- The worker uses the same database. Limit its connections, so that it cannot take them all from the web server.
- Log job ID, type, attempt and duration, and pass the trace ID of the request along.
- Say in the interface what is true: "We are sending the mail", not "Mail sent".

## Common mistakes

- `void sendMail()` without a catch. In Node, an unhandled rejection ends the process.
- Queueing before the commit. The worker looks for an order that does not exist yet (Topic 02).
- The worker returns an error nobody looks at.
- Passing the whole user object. Ten minutes later, the address in it is out of date.

## Advantages and disadvantages

**Advantages**

- Short answers, whatever happens afterwards.
- Partners may be down without your customers noticing.
- Load peaks are spread over time.

**Disadvantages**

- The result comes later, and the interface must show that.
- One more process to run and watch.
- Errors no longer appear where somebody is looking.

## When to use it, and when not

**Use it when**

- Anything slow, unreliable or not needed for the answer.

**Avoid it when**

- The customer cannot continue without the result.
- It is quick and only touches your own database. Then do it in the same transaction.

## Interview questions

**Why not simply leave out the `await`?** Because the work then exists only in the memory of one process. A deploy or crash loses it, nobody repeats it after an error, and nothing limits how much of it runs at once.

**What do you put in a payload?** IDs and what the worker cannot find out by itself, plus a version. No whole objects and no secrets.

## Exercises

1. Registration: check the address, save the user, send a welcome mail, create a customer in the CRM. What goes where?
2. A job has the payload `{ "user": { …all fields… } }`. Name two disadvantages.

<details><summary>Answers</summary>

1. Checking and saving in the request. Mail and CRM as two separate jobs, saved together with the user.
2. It may be out of date when the job runs, and personal data now lies in the queue, the logs and the dashboard.
</details>

## Summary

Do in the request what the customer needs for the answer. Store the rest as a job: a small row with a type, IDs and a version. A worker in its own process works it off, repeats it after errors, and loses nothing when a process dies. "Fire and forget" does lose it. Answer 202 with a status address if the client is waiting for the result.

## Quiz

1. What happens to unawaited work when the process is killed?
2. What does 202 mean?
3. Why IDs instead of objects?
4. Why are "mail" and "PDF" two jobs?
5. Why a separate worker process?

<details><summary>Quiz answers</summary>

1. It is lost, and nobody notices.
2. Accepted, but not finished. The client can ask for the status.
3. The worker reads the current state, the job stays small, and no personal data lies around.
4. An error in one would otherwise repeat the other.
5. Heavy jobs do not slow down requests, and both can be scaled separately.

</details>

## Runnable code

- [code/jobs.ts](code/jobs.ts): Mail in the request, "fire and forget" and a stored job compared, with a real process that is killed in between

---

← [Module index](../) · [A Job Queue in Your Database](../02-database-job-queue/) →
