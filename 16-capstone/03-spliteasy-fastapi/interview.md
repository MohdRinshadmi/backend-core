# SplitEasy — Interview Guide

> "How do you make sure that a customer never pays twice?" You have built the answer.

## The project in two minutes

Say it in your own words, with your own numbers:

> "SplitEasy splits shared expenses. Behind it is a double-entry ledger in PostgreSQL. Every expense and every payment is an entry whose postings add up to zero, and the database checks this at commit. Entries are never changed. A mistake is corrected by an opposite entry.
>
> Card payments go through an external provider, and there anything can fail. I first save the payment as pending, then call the provider with the payment's own ID as idempotency key, and then save the result. So every attempt is the same payment, also after a crash.
>
> Success arrives through a signed webhook. It can be forged, repeated, early or lost. I check the signature over the raw bytes, and a small state machine lets each step happen once. For lost events, a worker asks the provider.
>
> I tested the money rules with properties and with mutation tests. The mutation score is …%, and it showed me …"

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Double-entry ledger | A column `balance` | More rows and more thinking. It wins: every number can be explained |
| Integers in the smallest unit | `Decimal`, floats | You must know the decimal places of each currency when you show an amount |
| Stored balance next to the postings | Adding up on each request | A copy that can be wrong, so it is checked every night |
| One lock per group | Serializable, or no lock | Changes in one group wait for each other. For flatmates this is invisible |
| Three short transactions around the provider call | One long one | A visible state between them, and code that continues half-finished work |
| Hash chain | A normal log table | Changes in a group are written one after the other. It shows manipulation, but does not prevent it |
| Files in parts | One large object | The download has to join them. It wins: a crash costs one batch |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. Why not simply use `float` or a `balance` column?
2. How do you split €100 among three people?
3. What does an idempotency key do?

**Intermediate**

4. The provider does not answer within 3 seconds. What do you tell the customer, and what do you store?
5. How do you check a webhook?
6. The event "refunded" arrives before "succeeded". What happens?
7. What can a property-based test find that your examples do not?

**Advanced**

8. A user writes: "My balance is wrong by €20." How do you proceed?
9. For an hour, no payment has changed from pending to succeeded. What do you do?
10. You have to restore last night's backup at 15:00. What is wrong afterwards, and how do you repair it?

<details><summary>Show</summary>

**1.** Floats cannot store most decimal fractions exactly: 0.1 + 0.2 is not 0.3. The errors are small, but they add up and never go away. A balance column alone has another problem: if it is wrong, nobody can say why. With entries I can explain every balance, and the sum of a group must be zero, so I notice mistakes.

**2.** In cents, with integers: 10,000 divided by 3 is 3,333, and 1 cent is left. I give the rest to those with the largest cut-off fraction, and with equal fractions in the order of the request. So it is 33.34, 33.33 and 33.33. The important thing is a fixed rule: the same input always gives the same result, and the sum is always right.

**3.** The client creates it once per intention and sends it with each attempt. The server stores the key together with the result. A second request with the same key gets the stored answer. Another body with the same key is an error. The key and the work must be stored in the same transaction, or a crash in between makes it useless.

**4.** A timeout means unknown, not failed. Perhaps the money is gone already. I try again twice with the same key, which is safe because the provider recognises it. If it still does not work, the client gets `503`, and the settlement stays pending. A new attempt of the client continues it. I never store `failed` because of a timeout.

**5.** I read the raw bytes and calculate an HMAC over ID, timestamp and body with the shared secret. I compare in constant time, and refuse timestamps that are more than 5 minutes off. During a change of the secret, two are valid. Only then do I parse the JSON. After that I store the event ID with a unique constraint, against repetition.

**6.** The settlement is still pending, and becomes refunded, without an entry, because no money stayed with us. When "succeeded" arrives later, refunded is a final state, so nothing happens. I do not sort events by time. I only define which step is allowed from which state.

**7.** Combinations that I did not think of. My examples were 100 divided by 3 and similar ones. Hypothesis tries 2 cents for 3 people, where one person gets nothing, or 100 people with extreme weights. And it makes a failing example small, so that I can understand it.

**8.** First I look, and change nothing. I run the consistency check for this group. If the stored balance differs from the sum of the postings, the copy is wrong, and I look for the code path that updated one without the other. If they agree, the entries explain the balance, and I go through them with the user: often it is a voided expense or another way of splitting. The audit log shows who entered what. I correct with a new entry, never with an `UPDATE`. If the copy was wrong, I check all other groups, too.

**9.** I compare received and refused webhooks. If none arrive, I check the provider's status page, our address there, and the certificate. If they arrive and are refused with `401`, it is the secret or a proxy that changes the body. Was something deployed or rotated an hour ago? If they are accepted, I look at the processing: errors, locks, mismatching amounts. Meanwhile no money is lost: the worker asks the provider for pending payments. If it does not do this either, the provider itself is probably down. Then I tell the users, so that they do not pay again.

**10.** Everything since the backup is missing: expenses, cash settlements, new members. Card payments are the worst, because the money has really moved, and we know nothing about it. So first I stop writing and keep a copy of the broken database. Perhaps the missing part can be read from it. After the restore I run the consistency check. Then I ask the provider for all payments since the backup. For payments whose settlement still exists, the normal job is enough. Those created after the backup have a reference that we do not know, so I need the provider's list and must repair them one by one. Expenses must be entered again. The real lesson: with money, a nightly dump is not enough. Continuous archiving of the log reduces the loss to minutes.

</details>

## Be ready to show

- The `psql` session in which the database refuses an unbalanced entry
- The drawing of the card payment with every place where it can break
- The smallest failing example that Hypothesis found
- A mutant that survived, and the test that you wrote because of it

---

← [Rubric](rubric.md) · [Project brief](README.md) →
