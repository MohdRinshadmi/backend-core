# ClinicBook — Interview Guide

> Building it is half the work. The other half is explaining it in two minutes and defending it for twenty.

## The project in two minutes

Say it in your own words, with your own numbers:

> "ClinicBook is a booking backend for clinics, built with FastAPI and PostgreSQL. The interesting part is that many patients want the same slot at once. My first version checked and then inserted, and with 50 parallel requests it booked the slot several times. Now an exclusion constraint in PostgreSQL forbids overlapping appointments, so it is correct with any number of API processes.
>
> Mobile clients retry, so booking takes an idempotency key. The key, the appointment and its reminder jobs are written in one transaction. After a crash you have all of them or none.
>
> Reminders run in separate workers that claim jobs from a PostgreSQL table with `SKIP LOCKED` and a lease. Opening hours are stored as local time with the clinic's time zone, so clock changes just work.
>
> With 100,000 appointments, booking has a p95 of … ms at 100 requests per second. The first bottleneck was …"

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Exclusion constraint | `SELECT … FOR UPDATE`, or serializable | PostgreSQL only, one more index to maintain, rare deadlock retries |
| Job queue in PostgreSQL | Redis or RabbitMQ | More load on the main database, polling. It wins one transaction for data and jobs |
| JWT for 5 min, plus refresh | Server-side sessions | A stolen access token works for up to 5 min after logout |
| No grace period for refresh | A few seconds of tolerance | A client that refreshes twice in parallel is logged out |
| Slots calculated on request | A table with one row per slot | CPU time per search. It wins: changing a schedule changes one row |
| Failures are not stored under a key | Storing every answer | The same key may get a different answer later |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. How do you stop two patients from booking the same slot?
2. Why is a unique index on doctor and start time not enough?
3. When do you answer `401`, `403` and `404`?

**Intermediate**

4. A client gets a timeout while booking. What happens now?
5. How do you detect a stolen refresh token?
6. A clinic opens at 09:00. How do you store that?
7. How do two workers share the reminders without sending twice?

**Advanced**

8. All endpoints are slow at 09:00, but the database is nearly idle. What do you do?
9. Patients complain that reminders came two hours late last night. How do you investigate?
10. The company grows to 5,000 clinics in several countries. What do you change first?

<details><summary>Show</summary>

**1.** With an exclusion constraint on doctor and time range, for booked rows only. The database checks it at the moment of writing, so there is no gap between looking and booking. The loser's error becomes `409 slot_taken`. A check in the code before that is only for a friendlier message.

**2.** It compares start times, not periods. If the slot length changes from 30 to 60 minutes, a new 09:00–10:00 appointment overlaps an old one at 09:30, although the start times differ.

**3.** `401`: I do not know who you are. `403`: I know you, and this action is not for your role. `404`: the appointment does not exist *for you*. With `403`, an attacker could test which IDs exist.

**4.** The client cannot know whether the booking was made. It sends the same request with the same idempotency key. If the first one was committed, it gets the stored response. If not, the booking is made now. Without the key, a retry would report the patient's own slot as taken.

**5.** Every refresh token works once and belongs to a family, which is one login. If a used one comes back, two parties have it, and I cannot tell which one is the thief. So I revoke the family. The user logs in again and the thief is out. The cost: a client that refreshes twice in parallel looks like a thief too.

**6.** As local time "09:00", with an IANA zone such as `Europe/Berlin` on the clinic. A UTC time or a fixed offset would be wrong for half of the year. Appointments themselves are instants, so they are stored in UTC. I convert both ends of a window and cut the time in between, which also handles the nights with 23 and 25 hours.

**7.** Each worker claims one due job in a single statement with `FOR UPDATE SKIP LOCKED`, so they take different rows. A lease returns the job if the worker dies. Marking as sent works only for the current owner. One window remains: a crash after sending and before marking repeats the mail. I accept a rare double reminder rather than a missing one.

**8.** That pattern points to waiting for connections. I look at the pool's waiting time and at who holds connections. Typical causes are a slow call while a session is open, such as hashing or mail, a leak on an error path, or transactions idle in PostgreSQL. First aid is restarting or removing the slow call, not a bigger pool, which may only move the queue into the database.

**9.** I check the metric for the oldest due job: when did it rise, and when did it fall? Then the workers' logs for that time: were they running, was the mail server slow, did one job fail again and again? Then deploys and database events. Afterwards I add what was missing: an alert when the oldest due reminder is older than five minutes, because a worker that is not running logs nothing.

**10.** First I measure. Probably nothing dramatic is needed: bookings are small writes, and doctors do not share data. I would add read replicas for the slot search, partition appointments by month, delete old jobs, and move workers to their own pool. Several countries raise a legal question first: health data may have to stay in its region. One separate deployment per region answers that, and also limits how far a failure reaches.

</details>

## Be ready to show

- The race test failing with the naive version, and passing with the constraint
- One `EXPLAIN` before and after
- The k6 result, and what limited it
- One decision that you would make differently today

---

← [Rubric](rubric.md) · [Project brief](README.md) →
