# AskDocs — Interview Guide

> "How do you make sure that search shows nobody what they may not see?" Most candidates say "we filter". You can say where, twice, and why once is not enough.

## The project in two minutes

Say it in your own words, with your own numbers:

> "AskDocs finds passages in the documents of a company, by words and by meaning. It is four FastAPI services on Kubernetes, with PostgreSQL as the only truth.
>
> The index in OpenSearch is a copy. It follows the write-ahead log of PostgreSQL through Debezium and Redpanda. An event is only a hint: the indexer reads the newest state, and writes it with a revision, so an old event can never win. From saving to finding takes … seconds at p95.
>
> Adding a vector search was easy. Making the combination better than its parts was not. My first version was *worse* than vectors alone: 0.65 against 0.86 nDCG. The word search was too sure of itself. After three changes, I reached … .
>
> Rights are checked twice. In the index, so that the list is full. And in PostgreSQL before the answer, so that a right that was taken away is gone at once, although the index is some seconds behind.
>
> If the embedder dies, search goes on with words and says so. I promise 99.5% good searches, and in my experiment the alarm came after … seconds. I also deleted the index on purpose: it was back after … minutes."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Change data capture | Writing into both systems | Three more parts to run. In return, a crash between two writes cannot happen |
| Events are hints | Events with all data | One more query for each event. In return, order and repeats do not matter |
| Jobs in PostgreSQL | Jobs in Redpanda | Less throughput. In return, a retry in 30 minutes is one column |
| Two checks of rights | Only the filter in the index | One query for each search, … ms. In return, "at once" is true |
| A model on my own CPU | An API for embeddings | Smaller model, my own operation. In return, no document leaves the house, and no price for each question |
| Vectors saved in PostgreSQL, too | Only in the index | … GB. In return, a new index takes minutes and not hours |
| `degraded: true` | An error, or silence | Clients must understand a field. In return, search goes on, and nobody is misled |
| Four services | One | Network, tracing, more deployments. In return, the model can eat CPU without hurting the API |
| Sampling at the end of a trace | Sampling at the start | A collector with memory. In return, every error has a trace |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. What is the difference between keyword search and semantic search?
2. What do liveness, readiness and startup probes do?
3. What is an error budget?

**Intermediate**

4. Why not write into PostgreSQL and OpenSearch, one after the other?
5. How do you combine two lists with scores that cannot be compared?
6. How do you change the mapping of an index without a pause?
7. Why did you put the filter into the vector search, and not after it?

**Advanced**

8. Your index is eventually consistent. How can a right be gone at once?
9. How does one trace survive a database and an event log?
10. The restored database is from last night, and the index is from today. What now?

<details>
<summary><strong>Answers</strong></summary>

**1.** Keyword search counts words: which ones are there, how often, and how rare they are. It is excellent for names and codes, and finds nothing if the author used another word. Semantic search compares the direction of vectors, so "vacation" finds "holidays". But it mixes up E-4711 and E-4171, and it always finds *something*, also for nonsense. They fail at different questions. That is why a combination can be better than both.

**2.** Startup says "I am still loading", and stops the other two until it is done. My embedder needs it because of the model. Readiness says "send me requests", and may change often. Liveness says "restart me", so it must fail only if a restart helps. It never asks the database. Otherwise, a slow database restarts all of my pods.

**3.** If I promise 99.5%, then 0.5% may fail. In 28 days, this is about 3 hours and 20 minutes of complete failure. It is a budget: as long as something is left, we can take risks, such as deployments. When it is gone, we work on reliability. Alerts look at how fast it is used. At 14.4 times too fast, it is gone in two days, so a phone rings.

**4.** Because the process can die between the two lines. Then the document exists and search does not know it, and nobody ever notices. The other order is not better. There is no transaction over both systems. So I write only into PostgreSQL. Its log already has every change in the right order, and Debezium reads this log. If the indexer dies, it goes on at its last offset. At worst, it does something twice, and this does not matter.

**5.** I use the places and not the scores. Reciprocal rank fusion adds `1 / (60 + rank)` of both lists. It is simple and has almost nothing to tune. Its weakness is that it believes both lists equally: a bad list also has a first place. This made my first version worse than vectors alone. So I taught the word search to be silent when it only has weak matches. The other way is to scale the scores to 0–1 and use weights. In my measurements, both were about equal.

**6.** I build a second index next to the first one. A second consumer group writes all changes into it, and at the same time I fill it from PostgreSQL. Revisions decide who wins, so the order is not important. When it has caught up and the numbers fit, one request moves the alias. Nobody sees a moment without an index. The old one stays for a day, so I can go back. Vectors are saved in PostgreSQL, so this takes … minutes.

**7.** Because the nearest 50 may all be forbidden. Then somebody gets an empty list, although there are good documents that they may read. With the filter inside, the search looks for the nearest 50 *among the allowed ones*. My test has 60 hidden documents that fit better and 5 open ones. With the filter afterwards, the list is empty.

**8.** The index only proposes. Before I answer, one query asks PostgreSQL which of the candidates this person may read now. This query sees every commit, so whoever starts a search after the right was taken away does not get the document. The index may still be wrong in the other direction: a new right for a restricted document takes up to 5 seconds. I decided this on purpose. One mistake is a small wait, and the other one is a leak.

**9.** Over HTTP, the ID travels in the `traceparent` header. In the database, there is no header. So I save the text in a column, in the same transaction as the change. The worker and the indexer read it and continue the trace. Debezium in the middle knows nothing about this. If the indexer takes 100 events at once, this work belongs to 100 traces, so I use links there. And the collector waits for the whole trace before it decides whether to keep it.

**10.** First, I do not let the index repair itself. It has higher revisions than the database, so it would refuse everything that I send. Search would propose documents that do not exist. The check in PostgreSQL removes them from the answers, so nothing leaks, but lists get short. The right way is a new index from the restored database, and a new replication slot with a new snapshot. Then I switch the alias. For the wikis, I start a sync, which brings back today's pages. What people wrote directly since last night is lost, and this is the RPO of the database backup.

</details>

## Be ready to show

- One trace, from `PUT /documents/{document_id}` to OpenSearch
- The table of your relevance experiments, with the ones that failed
- `kubectl scale deploy/embedder --replicas=0` during a load, and searches that go on
- The deleted index, and a clock

---

← [Rubric](rubric.md) · [Project brief](README.md) →
