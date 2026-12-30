# LearnLoop — Interview Guide

> "Tell me about a system with long-running work." Most people describe a queue. You can describe what happens when the worker dies.

## The project in two minutes

Say it in your own words, with your own numbers:

> "LearnLoop is a platform for video courses. Instructors upload files of several gigabytes directly to an object storage. My API only signs addresses, and at the end asks the storage what has arrived.
>
> Then each video goes through six steps: checking, three renditions side by side, a poster, and publishing. The state of every step is in PostgreSQL, and RabbitMQ only says that somebody should look. So a message can be lost or come twice, and nothing happens. I can delete all queues, and the videos still get ready.
>
> A worker takes a step with a lease. If it dies, another one takes over after … seconds, and repeats only this step. If the storage is away, a step tries again for more than an hour, and then an operator sees a dead letter and can replay it.
>
> The videos come from a CDN. The addresses are signed and end after some hours. All learners share one copy, because the signature is not part of the cache key. The hit rate was … percent.
>
> Players report their progress every five seconds, which was … transactions per second. Now a script in Redis merges the reports, and a worker writes them in groups. That is … transactions per second. If Redis dies, we lose about one second of progress. We decided that this is fine for progress, and it would not be fine for a payment."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| State in a table, messages as a bell | State in the messages | One more write per step. In return, I can see, repair and repeat everything |
| My own small workflow | Temporal or a similar engine | I test the rules myself. In return, there is no further system to operate. With 30 steps, I would decide differently |
| RabbitMQ | A queue in PostgreSQL | One more system. In return, prefetch, delivery limits and many workers without load on the database |
| Leases with heartbeats | Trusting the queue alone | A write every few seconds. In return, a worker that hangs is noticed, and not only one that died |
| Work is thrown away on shutdown | Waiting for the end of a rendition | Some minutes of CPU. In return, a deployment takes seconds |
| Files named by their content | Names with numbers | One hash per file. In return, the cache may keep them for ever |
| Signature per video | Signature per file and person | A shared link works until it ends. In return, the CDN needs no knowledge about people |
| Write-behind for progress | Writing at once | About a second can get lost, and reading looks at two places. In return, … times fewer transactions |
| Refusing progress first | Slowing down everything | A few players send their report later. In return, watching never suffers |
| One conditional `UPDATE` for coupons | `SERIALIZABLE` | All wait for one row. In return, no second tries, and it is easy to explain |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. Why do the bytes not go through your API?
2. What is a dead-letter queue, and what do you do with the messages in it?
3. What does a CDN do, and what does "hit rate" mean?

**Intermediate**

4. RabbitMQ delivers a message twice. What happens in your system?
5. How do you protect files behind a CDN that does not know your users?
6. What is the difference between write-through and write-behind, and what can go wrong with the second one?
7. Two hundred people want fifty coupons. How do you prevent the fifty-first?

**Advanced**

8. A worker stops for two minutes, somebody else takes over its step, and then the first one wakes up. What happens?
9. Three steps run side by side, and the fourth one must begin after the last of them. How do you get this right?
10. You have 100 times more videos tomorrow. What breaks first, and what do you change?

<details>
<summary><strong>Answers</strong></summary>

**1.** A file of 5 GB would keep a connection, memory and network of my API busy for an hour, and a deployment would cut it off. With signed addresses, the client talks to the storage, which is made for this. It can repeat a single part. My API sees a few small requests. The price is that I cannot trust what the client says, so I ask the storage before I continue.

**2.** It is the place for messages that failed too often, or that nobody can read. Without it, a bad message is delivered again for ever and blocks the others, or it disappears. Mine come into a table with the reason and the error. An alert tells us. An operator repairs the cause and replays them. A list that nobody looks at is only a slow way to delete data.

**3.** Servers near the users keep copies of files. The hit rate is the part of requests that are answered from a copy. The rest goes to my storage. With 95%, my storage has 20 times less to do. It depends mostly on the cache key and on how long a file may stay.

**4.** The consumer looks at the state of the step. If it is done, it confirms the message and does nothing. If somebody else has it, the message goes back with a delay. If the step is free, it takes it with one conditional update, and only one can win. "Exactly once" is not something that a queue gives me. I get "at least once" from the queue, and make the work safe to repeat.

**5.** My API checks the right and signs an address with a secret that only it and the CDN know. The address contains the video and the end. The CDN calculates the signature again, for every request, before it looks into its cache. The signature is not part of the cache key, so all people share a copy. What I cannot do is take back a single address before it ends. If I needed that, I would make the time shorter, and let the player ask for a new one.

**6.** Write-through writes to the cache and the database before it answers. Write-behind answers after the cache, and writes to the database later, many changes at once. It is much cheaper if the same row changes often. Three things can go wrong. The cache dies before the flush, so changes get lost. A flush removes a change that came while it was writing. And somebody reads the old value from the database. I have a number for the first one, a version for the second, and I read both places for the third.

**7.** One statement increases the counter only if it is below the limit. PostgreSQL locks the row, so the requests come one after the other, and each one checks the condition against the newest value. Zero changed rows mean that the coupon is used up. The enrollment is in the same transaction, so a failure gives everything back. A `CHECK` in the table is my second wall.

**8.** Its lease has ended, and the step belongs to somebody else. The last statement of a worker contains its name and the number of the attempt. For the late one, this changes no row, so it throws its result away. The files that it has uploaded do not hurt, because their names come from their content, and no row points to them. A clean-up removes them later. A lock alone does not solve this, because nobody can tell a sleeping process that it has lost the lock. The place where the result is saved has to check it.

**9.** Each of the three saves "done" and then looks whether all are done. If two do this at the same moment, each one may see that the other is still running, and nobody starts the fourth. So I lock the row of the video first. Then they come one after the other, and exactly the last one sees three. As a second net, the relay looks at all videos from time to time and starts what can begin.

**10.** First the video workers, because CPU is what costs here. They scale with the number of machines, and the queue hides the peak. I would watch the age of the oldest step. Then the costs of storage and network, and not a technical limit. The relay and the table are fine for a long time: 100 times more videos are some hundred rows per second. I would give short videos a queue of their own, so that a clip of one minute does not wait behind ten lectures. And I would think about encoding a video in pieces on several machines at the same time.

</details>

## Be ready to show

- The board of a video while you kill a worker
- The two requests for one segment: signed with `HIT`, and not signed with `403`
- The graph of transactions with and without write-behind
- A dead letter, its reason, and the replay

---

← [Rubric](rubric.md) · [Project brief](README.md) →
