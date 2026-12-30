# FlashCart — Interview Guide

> "How do you avoid selling the same item twice?" is asked in nearly every backend interview. You have ten answers, and a script that proves yours.

## The project in two minutes

Say it in your own words, with your own numbers:

> "FlashCart sells limited goods in a few seconds. It is five Express services on Kubernetes, with PostgreSQL, Redis and Redpanda.
>
> With a row lock in PostgreSQL, I reached … orders per second, because everybody waits for the same row. So Redis decides with one Lua script, and says no to 95% of the people in … ms. Every yes is saved in PostgreSQL before the customer hears it. If Redis loses everything, the counter is built again. A number, the epoch, makes sure that a late yes from the old counter is worth nothing. I wiped Redis in the middle of a sale of 1,000 pieces, and sold exactly 1,000.
>
> Goods and money are in two systems, so there is a saga. The hard case is not a declined card. It is a bank that takes the money and does not answer. Then the order is cancelled after ten minutes, the goods go back at once, and the payment service keeps looking until the money is returned.
>
> If the bank is down, a circuit breaker opens after 20 calls, and new customers hear it before they reserve anything.
>
> And there are always more people than I can serve. A waiting room lets them in at a steady rate, and the gateway refuses early. With 5 times too much load, p99 for the others stays at … ms."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Redis decides, PostgreSQL remembers | Only a row lock | Two numbers that can differ, an epoch, a job that compares. In return, … times more orders |
| Reserve first, pay later | Pay first | Goods are blocked by people who do not pay. In return, nobody pays for something that is gone |
| Orchestration | Choreography | `orders` knows all others. In return, one place answers "what happened?" |
| Outbox | Sending directly after the commit | A table, a relay, some milliseconds. In return, no message is ever lost |
| Goods go back before the money | Waiting for the bank | A saga that stays open longer. In return, other customers can buy |
| `503` while the bank is down | Collecting orders for later | Lost sales. In return, no promises that I may not keep |
| A fixed moment for each ticket | A queue and a job | People who leave make holes. In return, no job, and "my turn?" costs almost nothing |
| Refusing early | A longer queue | Some people hear no. In return, the others get an answer in time |
| Five services | One | Network, tokens, contracts, tracing. In return, I know now what they cost |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. What is a race condition? Give an example from your shop.
2. What does a circuit breaker do, and what is it good for?
3. Why does `POST /orders` need an idempotency key?

**Intermediate**

4. Why not simply use one transaction for goods and money?
5. What is the outbox pattern, and which problem does it solve?
6. How do you process a message exactly once?
7. A thousand people want the same key in Redis. What do you do?

**Advanced**

8. The bank does not answer. Was the money taken?
9. Redis restarts, empty, in the middle of the sale. Go through it step by step.
10. Would you build it with five services again?

<details>
<summary><strong>Answers</strong></summary>

**1.** The result depends on who is faster. Two customers read "one is left", both subtract one, and both get it. Between reading and writing, the world has changed. The answer is to make both one step: an `UPDATE` with a condition, a lock, or a script in Redis that nobody can interrupt. A check in the code before the write is not enough, however short the time in between is.

**2.** It counts how often calls to another system fail. If it is too often, it stops asking for a while, and gives an error at once. This helps both sides: my customers do not wait for a timeout, and the other system can recover. After some seconds, it lets one call through. If it works, everything is normal again. It does not repair anything. I still need an answer for the time in which it is open.

**3.** Because an answer can be lost. The customer clicks, the order is saved, and the train goes into a tunnel. The app sends it again. Without a key, this is a second order. With it, I find the first one and give the same answer. The key is saved in the same transaction as the order, with a unique constraint, so also twenty requests at once make one order. The same key with another body is an error, because then somebody has a bug.

**4.** Because the bank is not in my database. There is a protocol for transactions over several systems, two-phase commit, but no bank offers it, and everybody would hold locks while they wait for the slowest one. So I take small steps, each one in its own transaction, and each one has an opposite: reserve and release, charge and refund. In between, others can see a state that is half finished. I have to give it a name and show it. Mine is `pending`.

**5.** I want to change my database and send a message. If I send first, the change may fail. If I change first, the process may die before it sends. So I write the message into a table, in the same transaction. A relay reads this table and sends. It may send twice, if it dies before it has marked the row. So I need consumers that do not mind. The cost is one more table, and some milliseconds.

**6.** I process it at least once, and make the second time harmless. The consumer saves the ID of the message in the same transaction as its work. If the ID is there already, it does nothing. The offset is committed at the very end. For calls to the outside, my table does not help, so the bank gets a key that is the same for each attempt. And if the ID is deleted after a month, the state of the order still says no.

**7.** First, I ask why they want it. For the page of the sale, an answer that is one second old is fine, so each process keeps it in memory, and only one request asks Redis. That took … commands per second down to … . For the counter itself, most people come after it is empty, so a flag in memory says no. Only then does splitting the counter help, and only if the parts are on different servers. The price is that "three pieces left" can be in three places.

**8.** I do not know, and this is a state of its own. I ask again with the same key. The bank takes the money only once for each key, so this is safe. If the time of the order is over, I cancel it and give the goods back. Then I stop asking for money, wait until my own last request must be dead, and look at the bank by reference. If there is a payment, I return it. If the bank is still silent, I try again later, for hours if necessary. An operator can see it. What I never do is treat a timeout as a no.

**9.** The script finds no counter, and says "unknown". One process gets a lock and raises the epoch of the sale in PostgreSQL. This waits for inserts that are running, and stops all later ones that have the old epoch. Then it counts: quantity minus reserved minus sold. It writes the counter and the limits of the customers into Redis, with the new epoch. In the meantime, orders wait for some milliseconds or try again. An order that got its yes from the old counter finds no row when it inserts, and starts again. The tickets of the waiting room are lost, too. I decided that people take a new one. This is a question of fairness, and not of money.

**10.** Not for a team of five people. One service with five modules would have one transaction for the order and its command, no tokens inside, no contract tests, and a trace that fits on one page. I would start like this, with clear borders. I would take `inventory` out first, when its reads need more machines than everything else, and `payments`, if only some people may touch its keys. I built five to learn what they cost, and I have a list.

</details>

## Be ready to show

- The script that closes the books after a sale: sold, paid, sent, difference
- `FLUSHALL` in the middle of a sale
- The two curves, with and without load shedding
- One saga that went backwards, step by step

---

← [Rubric](rubric.md) · [Project brief](README.md) →
