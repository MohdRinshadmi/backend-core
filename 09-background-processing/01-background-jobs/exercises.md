# Background Jobs — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/jobs.ts`. Why are there orders but no mails after "fire and forget"?
2. Which of these belong in a job: check the password, log the login, resize the avatar, read the basket?
3. The answer to an order with a mail job is 201, that to an export is 202. Why the difference?

## B. Build

4. Add a job type `invoice.create` to the script, and a table of handlers by type.
5. Add a field for the last error to the jobs, and show it in `GET /jobs/:id` without revealing internals.
6. Replace polling with SSE: the client gets an event when the job is done.
7. Protect `GET /jobs/:id`: only the person who started the job may see it.

## C. Reason

8. A colleague says: "Our process never crashes, so fire and forget is enough." What do you answer?
9. The payload contains the price. Is that right or wrong?
10. After moving mails to jobs, support hears "I got no mail" more often. What was missing?
