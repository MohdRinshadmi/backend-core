# GymFlow — Interview Guide

> "How do you make sure that nobody is charged twice?" is one of the best questions in an interview. You have an answer with three walls and a test that kills workers.

## The project in two minutes

Say it in your own words, with your own numbers:

> "GymFlow runs a gym: monthly memberships, classes with a waitlist, and a door that opens with a QR code.
>
> Billing runs on three workers without a leader. Each one asks the database what is due. A unique index allows one invoice for each period. The ID of the payment attempt is the idempotency key at the provider. If I get no answer, I do not know whether the card was charged, so I ask again with the same key. I stopped all workers for several periods, and afterwards every period was charged exactly once.
>
> Dates are calculated from the first day in the time zone of the gym. Somebody who joined on 31 January pays on 29 February and then on 31 March.
>
> Browsers use sessions in a cookie. The ID changes with every change of rights, and each write needs a CSRF token. Staff need a second factor, and every code works once.
>
> A free place in a class goes to the first person on the waitlist, in the same transaction that freed it. New features go live behind flags, which I can turn off on all servers within ten seconds."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Sessions in Redis | JWT | One lookup per request, and Redis must be there. In return, "sign out" works at once |
| CSRF token *and* `SameSite` *and* `Origin` | Only `SameSite` | A little more work in the web app. In return, one mistake is not a hole |
| Asking the database what is due | A scheduler with one leader | A query every minute. In return, no leader, no missed run, no double run |
| The call to the provider outside the transaction | Inside | A state "undecided" that I must handle. In return, no locks for ten seconds |
| Charging missed periods | Skipping them | Several payments after a long failure. It is right for a membership, and wrong for a reminder |
| `past_due` may enter, but not book | Locking out at once | Some days without payment. In return, an expired card costs no member |
| Locking the class | `SERIALIZABLE` | Bookings for one class wait for each other. In return, no repeats, and easy to explain |
| The flag is asked once per booking | At every step | Both ways live side by side for a while. In return, nobody changes rules in the middle |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. What is session fixation, and what stops it?
2. Why do you need a CSRF token, if CORS blocks other websites?
3. What is an idempotency key?

**Intermediate**

4. Three workers run the same schedule. How is each member charged once?
5. The provider does not answer. What do you do?
6. How do you calculate the date of the next payment?
7. How does a free place get to the right person?

**Advanced**

8. A member writes: "You charged me twice in March." How do you proceed?
9. It is 9 o'clock, and nobody was charged this morning. What now?
10. GymFlow grows to 5 million members. What changes?

<details><summary>Show</summary>

**1.** An attacker gets a session ID before the login, brings the victim to use it, and is signed in together with them. The service creates a new ID at the login and deletes the old one, so what the attacker knows is worthless. It also never accepts an ID that it did not create. I do the same after the second factor and after a new password.

**2.** CORS controls who may *read* an answer. A simple form can still *send* a request, and the browser adds the cookie. The cancellation has happened then, even if the attacker never sees the answer. The token is something that a foreign page cannot know, because it cannot read my answers. `SameSite=Lax` stops most of these requests already, but not those from other subdomains, and it depends on the browser.

**3.** A name for an intention, chosen by the caller. If the same key arrives twice, the receiver does the work once and gives the same answer again. For payments, the key is the ID of my attempt, which I store before the call. So I can repeat the request after a crash without fear.

**4.** Nobody asks "is it 06:00?". Each worker asks the database whose period is over. `FOR UPDATE SKIP LOCKED` gives every worker other rows, which is only for speed. The real promise is the unique index on subscription and start of the period: a second invoice cannot exist. If a worker dies after the commit, there is an attempt without an answer, and another worker continues it with the same key.

**5.** A timeout means "unknown" and not "failed". I leave the attempt undecided, and never start a second one, because both could succeed. I repeat the same request with the same key, or read the payment if I know its ID. Usually the webhook answers first. All three ways end in the same function, and the first decision counts.

**6.** I store the day on which it began and the number of the period, and add the months to the *first* day. If the month is too short, its last day counts. Then I combine the date with 06:00 in the time zone of the gym, and only this result becomes UTC. If I added a month to the last date, the 31st would become the 28th for ever. If I added 30 days, every date would move.

**7.** Booking and cancelling lock the row of the class. Who cancels moves the first waiting person up in the same transaction. So there is never a moment when the place is free and visible for others. A new request gets a place only if there is a free one *and* nobody waits. I tested it with a cancellation against a new booking, many times.

**8.** I look for facts first: the invoices of this member, the attempts, and the payments at the provider. Several stories are possible. Two different periods, because February was charged late: correct, but badly explained. Two payments for one invoice: then the idempotency keys differ, and somebody started a second attempt while the first was undecided. Two subscriptions, for example of a partner with the same card. If it was our mistake, the member gets a refund at once. Then I look with the daily check for others with the same pattern, because there is rarely only one. At the end, I write a test that repeats it.

**9.** First, what is the effect: nobody is locked out, because `active` lasts until a payment fails. So there is time to think. I look at the age of the oldest due subscription, and whether workers run. Then the provider: undecided attempts would show that it does not answer. If the workers were off, I start them, and they catch up by themselves. Before that, I check that not too many payments start at once. Afterwards, the important question is why a person noticed it and not the alert.

**10.** 5 million members on 30 days are 170,000 payments a day, and most of them at 06:00 local time. The database can do that. The provider has a limit, so I spread the payments over some hours and give each worker a share. The query for due subscriptions stays fast because of its partial index. Old bookings and check-ins go into partitions by month. Sessions grow to some gigabytes in Redis, so I need a cluster, and I must know what happens if a part of it is lost. The gyms are independent, so later I can split the data by gym. A single gym always fits on one server.

</details>

## Be ready to show

- Three workers, `docker compose stop worker`, a pause, `start`, and the list of invoices without a gap
- The wrong version with `setInterval` that charges three times
- Your attack page, with and without `SameSite` and the token
- A flag that you turn off while somebody watches the screen

---

← [Rubric](rubric.md) · [Project brief](README.md) →
