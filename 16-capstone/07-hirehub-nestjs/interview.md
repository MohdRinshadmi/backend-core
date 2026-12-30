# HireHub — Interview Guide

> Many candidates have added a search. Few can say how good it is, how old its data is, and what happens when it is gone.

## The project in two minutes

Say it in your own words, with your own numbers:

> "HireHub is a job board. It is a modular monolith in NestJS: five modules, each with its own schema, and a tool in CI stops imports past the front door.
>
> PostgreSQL is the truth, and OpenSearch is a copy. Each change writes an event into an outbox, in the same transaction. A worker passes it on. The consumer reads the current state and writes it with its version, so an old event can never overwrite a newer one. After … seconds, a closed job is gone from the search. I can build the index anew while people search.
>
> I measured the search with 18 judged queries. The first version had an nDCG of …, and now it has …. The largest step was …. CI fails if it gets worse.
>
> People sign in with Keycloak. My API checks signature, issuer, audience and type of each token without a network call. Rights come from the database, so a change is valid at once.
>
> And I replaced the salary by a salary range in a table with a million rows, in seven steps, with 50 requests per second and no failed one."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| Modular monolith | Microservices | Everything is deployed together. In return, one transaction, one log, no network between the parts |
| Keycloak | Own passwords | One more server that must run. In return, MFA, company login and password reset are not my code |
| Checking tokens myself | Asking Keycloak for each request | A token lives up to 5 minutes after somebody was blocked. In return, no network call, and Keycloak may be down |
| Rights from the database | Rights in the token | One query per request. In return, a change counts at once |
| Outbox | Sending directly | One more table and a second of delay. In return, no event without a change, and no change without an event |
| Events without content | Complete events | One more query in the consumer. In return, order does not matter, and no personal data is in the queue |
| Closed jobs stay in the index | Deleting them | Some space and one more filter. In return, late events are harmless |
| Two columns side by side for some days | Renaming in a pause at night | Seven small steps instead of one. In return, no pause, and a way back |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. What is the difference between an ID token and an access token?
2. What is a modular monolith?
3. What problem does an outbox solve?

**Intermediate**

4. Which checks does your API do with a token?
5. Two events about the same job arrive in the wrong order. What happens?
6. How do you know whether your search is good?
7. When do you answer `403`, and when `404`?

**Advanced**

8. A company writes: "Our job is closed, but people still find it." How do you proceed?
9. You start a migration, and suddenly every request hangs. What do you do?
10. HireHub now has 200 developers and 50 million jobs. What changes?

<details><summary>Show</summary>

**1.** The ID token tells an application who has just signed in. Its audience is this application. The access token is a permission for an API, and its audience is the API. If my API accepted ID tokens, then every website where somebody signs in could use their token against me. So I check the audience and also the type, because a wrong configuration can put my API into the audience of an ID token.

**2.** One program, deployed as one piece, but divided inside like separate services. Each module has its own tables and a small public interface, and others may use nothing else. A tool checks it, because good intentions last about three weeks. I get simple transactions and one deployment, and I can take a module out later, where the wall already is.

**3.** I want to change my database and tell somebody else, and no transaction covers both. If I save first and crash, nobody hears about it. If I send first and the saving fails, I have told a lie. So I write the message into my own database in the same transaction. A worker sends it later, perhaps twice. This is why the receivers must be able to handle an event twice.

**4.** Signature with a key from the issuer in my configuration, and only RS256, so nobody can choose "none" or use the public key as a password. Then `iss`, `aud`, and `exp` with 5 seconds of tolerance. Then the type, because of ID tokens, and the scope. All failures look the same from outside, and my log knows the reason. After this I know *who* it is. What they may do is another question.

**5.** Nothing bad. The event only says which job has changed. Both consumers read the current state, and write it with the version from PostgreSQL. OpenSearch refuses a version that is not newer. The one difficult case is deletion, because OpenSearch forgets versions of deleted documents after a minute. So I do not delete, but mark as closed.

**6.** I have queries with judged results, and calculate nDCG@10: good results count more at the top, and 1 is the best possible order. The number alone says little. The change says a lot: I change one thing and measure again. I also keep queries that I do not look at while tuning, because otherwise I only learn the answers by heart. In production, I would add the searches without a result and the clicks.

**7.** If somebody may see a thing but not do this, it is `403`. If they may not even know that it exists, it is `404`. So a viewer gets `403` when they try to decide, and a recruiter of another department gets `404` for the application. One function decides about both. If each route decided alone, one of them would tell a secret sooner or later.

**8.** First, I look whether it is one job or all. I compare the version in PostgreSQL with the one in the index. If the index is older, I follow the event: is it in the outbox, is it published, did the consumer handle it, or is it in "failed"? A metric for the age of the outbox shows whether everything is late. If only one consumer is broken, I repair it and publish the events again. For the company, I write this one job anew at once. If the index is right, somebody sees an old page: a cache, or another website that copied the job. At the end I ask why the nightly comparison did not find it before the customer.

**9.** I stop the migration, at once. It probably waits for a lock, and everybody else waits behind it. Stopping it frees them within a second. Then I look into `pg_stat_activity` for the transaction that held the table. Often it is a report, or a connection that is "idle in transaction". Afterwards the migration gets a `lock_timeout` of two seconds and repeats by itself. This should be the rule for all migrations and not a lesson that everybody learns alone.

**10.** 200 developers in one program get in each other's way, at the deployment above all. The search would leave first: it has no tables of its own, listens only to events, and needs other computers. The applications would stay near the jobs as long as possible, because they share a transaction. 50 million jobs are possible for PostgreSQL, but the old ones move into partitions. The index needs several shards, and filters by country could decide where a search goes. The outbox becomes the bottleneck, and then I would read the log of the database with Debezium. And personal data gets rules for each country: where it lies, and when it is deleted.

</details>

## Be ready to show

- The rule for the walls, and a pull request that it stopped
- A closed job, a replay of all events, and a search that still does not find it
- The table with your nDCG after each step, also the steps that did not help
- The graph of the migration: 50 requests per second, and no error

---

← [Rubric](rubric.md) · [Project brief](README.md) →
