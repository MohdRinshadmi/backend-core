# PayWave — Interview Guide

> "Tell me about event sourcing" usually gets a definition. You can tell what it cost you.

## The project in two minutes

Say it in your own words, with your own numbers:

> "PayWave is a wallet: deposits, payments between people, and payouts to a bank. It is four NestJS services on Kubernetes.
>
> The ledger saves events and never changes them. Every movement has two sides, and the sum of everything is zero at every position. The rules are pure functions. I test them with random series of commands, and with mutation tests: … % of the mutants are found.
>
> Reading comes from projections. A write returns its position, and the next read can demand it, so people always see what they have just done. The lag has a p99 of … ms. My favourite bug was here: two transactions commit in another order than their numbers, and the projector skips an event for ever.
>
> A payment above €500 needs a second factor, and the confirmation belongs to this amount and this recipient. The limit counts 24 hours, because a thief can divide.
>
> Services know each other by certificate, passwords for the database live for one hour, and IBANs are encrypted with a key that I have changed under load.
>
> And I destroyed the database on purpose. I had it back after … minutes, at the exact second. The hard part was not PostgreSQL. It was everything that was newer than the ledger afterwards."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Events are the truth | A table with balances, and a table with entries | Snapshots, projections, old formats for ever. In return, a proof for every balance, and views that I can invent later |
| Both wallets in one transaction | A saga for each transfer | Ledger must stay in one database. In return, there is no "half a payment" |
| Optimistic versions for senders | Locks for everybody | Repeating in the code. In return, no waiting in the normal case |
| A position for reading my own writes | Always reading from the ledger | A header that clients must know. In return, reading does not touch the ledger |
| One order for all commits | Reading by transaction ID | A limit of … payments per second. In return, a projector that is easy to understand |
| A confirmation for one payment | "Confirmed for 15 minutes" | One more step for people. In return, a thief cannot add a payment |
| Names outside of the events | Everything in the event | One more join. In return, I can forget somebody |
| Vault | Keys in Kubernetes Secrets | A system that can be away. In return, a stolen dump is worth nothing |
| mTLS in my code | A service mesh | I have to change certificates myself. In return, no sidecars, and I know what a mesh does |
| Differences are only shown | Automatic corrections | A person has work. In return, no bug can "repair" real money |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. Why do you save money as whole cents?
2. What is double entry, and which bugs does it find?
3. What is the difference between encryption and hashing? Where do you use which one?

**Intermediate**

4. How do you stop two payments from spending the same money?
5. What is CQRS? Do you need event sourcing for it?
6. Somebody pays and sees the old balance. What do you do?
7. What are RPO and RTO? What are yours, and how do you know?

**Advanced**

8. Events can never be deleted. A customer wants to be deleted. And now?
9. You restore the ledger to 15:03. What is wrong in the rest of the system?
10. When would you *not* use event sourcing?

<details>
<summary><strong>Answers</strong></summary>

**1.** Floating point numbers cannot hold most decimal fractions: `0.1 + 0.2` is not `0.3`. One error is tiny, but the books no longer agree, and nobody can say why. Whole numbers of the smallest unit are exact. The currency belongs to the number, because yen have no cents, and because adding euros to dollars must be an error.

**2.** Every movement has two sides, and their sum is zero. Money never appears or disappears, it only moves. So one sum over everything finds a whole class of bugs: a payment that was taken and never given, a deposit without its source, a job that ran half. It does not find a payment to the wrong person. For this, there are the check against the events and the comparison with the bank.

**3.** Encryption can be turned back with a key, and hashing cannot. IBANs are encrypted, because the bank needs them. Passwords are hashed with Argon2id, which is slow on purpose. Session tokens are long and random, so a fast hash is enough. For searching by phone number, I use an HMAC, a hash with a key. A plain hash would not help: there are so few phone numbers that somebody can try all of them in minutes.

**4.** Each wallet is a stream with versions, and the database has a unique constraint on stream and version. Both payments read version 12, and both want to write version 13. One of them wins. The other one reads again, and decides again with the new balance. So the constraint is the lock, and nobody waits in the normal case. For somebody who only receives, there is no rule to check, so I do not repeat. I take the next version under a short lock. Otherwise, a popular shop would be a long series of lost races.

**5.** Separate models for writing and for reading. It can be as small as a view, or a second table. You can have it without events. The other way round is harder: with event sourcing, you nearly always need it, because nobody can answer "all wallets above €100" from a list of events. The price is that reading is a little behind.

**6.** First, I name it: the projection is behind. Every write gives back its position. The client sends it with the next read, and the server waits until the projection has reached it, for at most two seconds. Then it says `503`, instead of showing something old. Without the header, an old balance comes with its time. Other ways: reading my own data from the ledger for some seconds, or showing the expected result in the app.

**7.** RPO is how much data I may lose, as a time. RTO is how long it may take until it works again. Mine are 5 and 30 minutes. I know because I measured them: the newest piece in the archive was … seconds old, and the restore took … minutes, of which … were searching for a command. The first drill took far longer. A number without a drill is a wish.

**8.** Nothing personal is in the events, only IDs. Names, email and phone numbers are in a normal table, and I delete them there. The books still agree, and the ID means nobody any more. If personal data had to be in events, I would encrypt it with a key for each person, and delete the key. Backups keep the person until they are too old, and after a restore, the list of those who have left is applied again. How long amounts must be kept is a question for a lawyer, and not for me.

**9.** Everything that has seen the future. The projections contain payments that never happened, and they would skip new events, because they have already seen those positions. Snapshots may be too new. The bank has made payouts that my ledger does not know. Customers have seen "completed". So: stop writing, restore, build all projections and snapshots again, then compare with the settlement file, and only then open. The lost payments are a list that people work through.

**10.** Nearly always. If nobody asks "how did it get here?", a table is simpler. An audit table or change data capture often gives enough history for a tenth of the price. The costs are real: formats that live for ever, delays, rebuilds, deleting, and a team that must learn it. It is worth it if the history *is* the business: ledgers, bookings, stock. And then only for this part. The accounts of PayWave are normal rows.

</details>

## Be ready to show

- One balance, explained line by line from the first event
- The test for the lost event, once without your solution, and once with it
- A failing example of fast-check, before and after it was made small
- A dump of the database, and nothing to read in it
- The canary that went back without you
- The report of the restore, with a timeline in minutes

---

← [Rubric](rubric.md) · [Next project: RideNow](../14-ridenow-gin/) →
