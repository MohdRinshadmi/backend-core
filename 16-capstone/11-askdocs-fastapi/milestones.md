# AskDocs — Build It Step by Step

> Ten milestones from an empty folder to a search that knows what people mean, and what they may see. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--four-services-and-one-door) | Four services and one door | ●●●○ | 5–6 days |
| [M2](#m2--a-polite-reader) | A polite reader | ●●●○ | 4 days |
| [M3](#m3--a-finger-on-the-last-line) | A finger on the last line | ●●●● | 5 days |
| [M4](#m4--words-and-meaning) | Words and meaning | ●●●● | 5 days |
| [M5](#m5--locked-shelves) | Locked shelves | ●●●● | 4 days |
| [M6](#m6--a-number-instead-of-an-opinion) | A number instead of an opinion | ●●●○ | 3 days |
| [M7](#m7--one-request-one-story) | One request, one story | ●●●● | 4 days |
| [M8](#m8--a-promise-and-an-alarm) | A promise and an alarm | ●●●○ | 2–3 days |
| [M9](#m9--break-it-on-purpose) | Break it on purpose | ●●●● | 4 days |
| [M10](#m10--from-nothing-to-everything) | From nothing to everything | ●●●○ | 3 days |

The times are a rough guide for evenings and weekends. This is about four times as much as one of the first projects.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8080 RECEIVER_HOST=host.docker.internal npx tsx --test 16-capstone/11-askdocs-fastapi/acceptance/<file>
```

### A folder layout that works

```text
askdocs/
├── src/askdocs/
│   ├── api/               # entry point: routers, dependencies, errors
│   ├── worker/            # entry point: takes jobs, reads wikis
│   ├── indexer/           # entry point: follows events
│   ├── embedder/          # entry point: the model
│   ├── domain/            # pure: passages, combining lists, rights, retry times
│   ├── store/             # PostgreSQL
│   ├── search/            # OpenSearch: mappings, queries, aliases
│   └── platform/          # config, logging, tracing, http client, tokens
├── migrations/
├── tests/unit/  tests/integration/  tests/api/
├── relevance/             # your own judged questions, and the script that measures
├── deploy/chart/          # Helm: the four services
├── deploy/systems/        # values for PostgreSQL, Redpanda, OpenSearch and the others
├── deploy/chaos/          # experiments
├── infra/                 # Terraform: cluster, topics, realm
├── load/                  # k6
├── docs/adr/  docs/dr/  docs/perf/  docs/runbooks/  docs/incidents/  docs/threat-model.md
├── Dockerfile  Dockerfile.embedder  Makefile  pyproject.toml  uv.lock  openapi.yaml
```

**Rule of thumb:** `domain` imports nothing from the other folders. The four entry points import each other never.

---

## M1 — Four services and one door

**Objective:** a cluster that starts with one command, and an API that checks tokens properly. The other three services can do nothing yet, except live and die well.

**Topics:** [Kubernetes basics](../../11-devops/04-kubernetes-basics/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/), [OAuth 2](../../02-authentication-authorization/06-oauth2/)

### Steps

**One service, without a cluster**

1. **Do the set-up of a FastAPI service** as in [ClinicBook, M1](../01-clinicbook-fastapi/milestones.md#m1--foundation-and-contracts). If you have built ClinicBook, copy it, and read every line again.
2. **Make four entry points.** Same package, same lockfile, another command. The worker and the indexer have a small HTTP server only for probes and metrics.
3. **Check tokens** in one dependency: signature with a key from the JWKS, `iss`, `aud`, `exp`, and only the algorithms that *you* allow. Keep the keys in memory, and load them again when an unknown `kid` comes, but not more than once a minute.
4. **Create people when they come.** The first request makes a row from `sub`, email and name. Ten first requests at once make one row.
5. **Add spaces and groups.** Rights come later. For now, only the owner sees a space.

**The cluster**

6. **Create a kind cluster** with a configuration file: one node for the control plane, two for work, and the ports from the [README](README.md#15-infrastructure). Start with a script. Terraform follows in M10.
7. **Install the systems** with their Helm charts or with small manifests. Pin every version. Begin with PostgreSQL, Keycloak and the gateway only.
8. **Write one Helm chart** for your four services, with a loop over a list, and not with four copies.
9. **Give each service three probes** and a reason for each number. The embedder loads a model for some seconds: this is what the *startup* probe is for. Liveness never asks another system. Why?
10. **Set requests and limits.** Measure first. A limit for memory that is too small kills the embedder at the first long text.
11. **Install Envoy Gateway,** and write one `HTTPRoute` that leads only to `api`. `/metrics` must not be reachable from outside.
12. **Close everything else** with network policies: deny all, then allow the arrows from the [picture](README.md#10-architecture). Check first that the network of your cluster really enforces them.
13. **Keep secrets out of Git,** also out of `values.yaml`.

**Expected behaviour:** `make up` on a machine that has only the tools. After some minutes, `curl localhost:8080/readyz` gives `200`.

**Done when**

- [ ] `make down && make up` works twice in a row, without a hand on the keyboard
- [ ] A pod of the embedder cannot open a connection to PostgreSQL, and you tried it
- [ ] ADR written: why four services, and why not two or seven
- [ ] `foundation.test.ts` passes through the gateway

---

## M2 — A polite reader

**Objective:** 9,000 pages from a wiki that is slow, rude and sometimes away.

**Topics:** [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/), [Retries and dead letters](../../09-background-processing/04-retries-and-dead-letters/), [SSRF](../../08-security/07-ssrf/)

### Steps

1. **Save documents** with their job in one transaction. The queue is a table with `FOR UPDATE SKIP LOCKED`, as in [ClinicBook, M8](../01-clinicbook-fastapi/milestones.md). Why not Redpanda? Write it down: a retry after 30 minutes is simple in a table, and hard in a log.
2. **Clean the text.** Markdown, HTML and plain text become the same thing: a list of sections with a heading and text. Scripts, styles and navigation are gone. Entities are characters.
3. **Cut sections into passages** with a pure function. A passage never crosses a heading. A long section is cut at the end of sentences, with some overlap. The model reads only its first 256 to 512 tokens, and says nothing about the rest. Look up the limit of yours.
4. **Fail with a reason** if no text is left. This is `no_text`, and not a retry.
5. **Read the feed completely first,** and then decide. What is new, what has changed, what is gone? If the last page of the feed fails, you know nothing about "gone".
6. **Make one job for each page.** Then a page can fail alone, and several workers can help. Limit the requests to one *wiki*, and not the ones of one worker.
7. **Give every request a limit for its whole time.** A timeout for reading starts again with each byte. A server that sends one byte per second never reaches it.
8. **Sort the errors** into three groups: try again (`429`, `5xx`, broken connection, timeout), give up (`4xx`, wrong host, too large), and *your* bug. Retries wait with jitter, and `Retry-After` counts.
9. **Write dead letters,** show them, and replay them.
10. **Check every address,** also of pages and redirects, against `SOURCE_HOSTS`. The feed comes from outside, and may contain anything.
11. **Protect from mass deletion.** An empty feed with status `200` is the most dangerous answer of all.
12. **Finish the sync.** Who notices that the last of 9,000 jobs is done, if three workers work? You have solved this in [LearnLoop](../09-learnloop-nestjs/hints.md#m3-the-workflow), if you built it.

**Expected behaviour:** the wiki is away for an hour, in the middle of a sync. When it is back, the sync ends by itself.

**Done when**

- [ ] You killed a worker during a sync, and every page came once
- [ ] A property test with Hypothesis: every character of the text is in at least one passage, and no passage is too long
- [ ] The waiting times last for more than an hour, and the calculation is in an ADR
- [ ] `ingestion.test.ts` passes

---

## M3 — A finger on the last line

**Objective:** the index follows the database. Always, in the right order, and also after a crash.

**Topics:** [Kafka and event logs](../../06-backend-architecture/06-kafka/), [Keeping the index in sync](../../10-search-file-handling/09-keeping-the-index-in-sync/), [Outbox and idempotent consumers](../../06-backend-architecture/08-outbox-and-idempotent-consumers/)

### Steps

1. **Write down why** `save in PostgreSQL, then save in OpenSearch` is wrong. Draw the crash between the two lines. This is the reason for everything that follows.
2. **Set `wal_level=logical`,** and create a user for replication and a publication with *exactly* the tables that the indexer needs. `index_state` is not among them.
3. **Start Kafka Connect with Debezium,** and register the connector from a file. Look at the events with `rpk topic consume` before you write any code: insert, update, delete, and the empty message after a delete.
4. **Think about the key.** All events of one document must be in one partition, or their order is gone. What is the key of an event for a passage, if you do nothing?
5. **Decide what an event means.** Either it contains everything that the index needs. Or it only says "look at document 7", and the indexer reads the newest state from PostgreSQL. Compare both in an ADR: load, order, simplicity.
6. **Write the indexer:** event, passages, index, `searchable_version`, and *then* commit the offset. Switch off automatic commits.
7. **Write with a version.** OpenSearch can refuse a document that is older than the one it has: `version_type=external`. Use `revision` for this, and not `version`. Why does `version` fail when somebody restricts a document? A conflict is not an error here. It is good news.
8. **Remove the old passages.** Version 2 has two passages, and version 1 had six.
9. **Handle deletions,** and think about the event that comes after them.
10. **Take events in groups.** One request to OpenSearch for 100 passages, and not 100 requests. An answer with status 200 can still contain 3 failures.
11. **Decide about an event that always fails.** If you stop, everything stops. If you skip it, something is missing. Where do you write it down?
12. **Watch the slot.** A connector that is off makes PostgreSQL keep its whole log, until the disk is full. Set a limit (`max_slot_wal_keep_size`), and an alarm that is much earlier.
13. **Measure the delay** from the commit in PostgreSQL to the index, as a histogram.

At this point, words are enough for the index. Vectors come in M4. Search can be a simple `match`, with a filter for spaces that the caller owns.

**Expected behaviour:** you kill the indexer while 1,000 changes come. It starts again, and after some seconds, nothing is missing.

**Done when**

- [ ] You killed the indexer, Connect and Redpanda, one after the other, during a load. A script compared PostgreSQL and the index afterwards, and found no difference
- [ ] The script runs every night, and has a metric
- [ ] A runbook "the replication slot is growing"
- [ ] `cdc.test.ts` passes

---

## M4 — Words and meaning

**Objective:** "vacation" finds "Holidays", and "E-4171" finds E-4171.

**Topics:** [Elasticsearch](../../10-search-file-handling/08-elasticsearch/), [Relevance and semantic search](../../10-search-file-handling/10-relevance-and-semantic-search/)

### Steps

**The model**

1. **Read the [ten lines](hints.md#embeddings-in-ten-lines),** and try a model in a notebook: ten sentences, one question, and the numbers. You need half an hour for this, and it saves days.
2. **Choose a small model** with a licence that allows your use, and with 384 dimensions. Write an ADR with size, speed on your CPU and the result of M6.
3. **Write the embedder:** a list of texts in, a list of vectors out. Load the model once, before "ready". The model is a part of the image, pinned to one revision.
4. **Do not block the event loop.** Calculating takes 20 ms of pure CPU. A few threads for the model, a queue with a limit in front of them, and `503` if it is full. Questions of people go before texts of the indexer.
5. **Collect texts** into groups. 32 texts at once are much faster than 32 times one text. Measure.
6. **Ask for a token** of its own (client credentials), with the audience of the embedder. Keep it until shortly before its end.
7. **Save every vector** in `embeddings`, with the model and a hash of the text. A new index should cost minutes, and not hours of CPU.

**The index**

8. **Write the mapping by hand:** `strict`, text with an analyzer, codes as whole words, the vector with the right number of dimensions and the right distance, and the fields for the filter.
9. **Look at what the analyzer does** with `E-4711` and `svc-marten`. Then add a field in which codes stay in one piece.
10. **Search twice,** and combine. Do it yourself first, with ranks (RRF), in a pure function. OpenSearch can also do it, with a `hybrid` query and a search pipeline. Compare.
11. **Give one passage for each document:** the best one.
12. **Wait for the embedder for 150 ms,** and not longer. After that, search with words and say `degraded: true`. A circuit breaker saves the 150 ms when it is really dead.
13. **Never put a question into a query language.** `query_string` understands `AND`, `*` and `field:`. People do not mean this.

**The switch**

14. **Work with an alias.** Services search in `passages`, and behind it is `passages-v7`.
15. **Build a new index without a pause.** Changes come while you copy, so both indexes need them. When is the new one complete? Then switch in one request.

**Expected behaviour:** `POST /search` with "somebody stole my computer" gives "Lost devices" at the top, in less than 100 ms.

**Done when**

- [ ] ADR written: vectors in OpenSearch against vectors in PostgreSQL with pgvector, with your own numbers
- [ ] `EXPLAIN` for the search: you can say for one result why it is on this place
- [ ] A new index was built under load, and no search failed
- [ ] `hybrid-search.test.ts` passes, once also with `REINDEX_CMD`

---

## M5 — Locked shelves

**Objective:** search finds only what somebody may read, and nobody gets a hint about the rest.

**Topics:** [Broken access control](../../08-security/08-broken-access-control/), [RBAC, ABAC and ReBAC](../../02-authentication-authorization/11-access-control-models/), [CAP and consistency models](../../04-databases/07-cap-and-consistency/)

### Steps

1. **Write one function** `readable(person)` that answers for a space and for a document. Every route uses it. Search uses it, too. Two versions of this rule will differ after three months.
2. **Write the table of rights as a test,** with every route and every role, before you write the code.
3. **Filter in the index.** The query gets the list of spaces that the caller may read. For restricted documents, the index needs the readers. Which changes then need a new event, and how many passages does one of them touch?
4. **Filter both halves.** The vector search needs the filter *inside*, and not afterwards. Try it wrong once: 60 hidden documents that fit better, 5 open ones, and look at what the reader gets.
5. **Check again at the end.** The index is some seconds behind. So take the best 20 documents, ask PostgreSQL which of them this person may read *now*, and only then answer. This one query with 20 IDs makes "at once" possible.
6. **Decide in which direction you may be wrong,** and write it down for each kind of data. A new right that comes 5 seconds late costs a smile. An old right that stays 5 seconds costs a job.
7. **Do not cache rights.** If you must, then not longer than one request.
8. **Look for hints.** Numbers of results, different answer times, `403` instead of `404`, an ID in a log that others can read.
9. **Think about the moment of creation.** A document is saved, and one second later it is restricted. Who could find it in between? See the last test of the file.

**Expected behaviour:** a person searches in a loop. The owner removes them from the group. No search that begins after the answer contains the document.

**Done when**

- [ ] The matrix in your own tests has every route of the contract, and a test fails if a new route is missing in it
- [ ] ADR written: which kind of data may be wrong, how long, and in which direction
- [ ] You removed the second check, and saw which test fails
- [ ] `permissions.test.ts` passes

---

## M6 — A number instead of an opinion

**Objective:** "I think it is better now" becomes "0.84 to 0.88, and two questions became worse".

**Topics:** [Relevance and semantic search](../../10-search-file-handling/10-relevance-and-semantic-search/)

### Steps

1. **Read the judged set** in [acceptance/relevance](acceptance/relevance/), and guess for five questions what search will do.
2. **Write `nDCG@10` and `recall@10`** as pure functions. Test them with a list that you calculated on paper.
3. **Write a script** that asks all questions in the three modes, and prints one line for each question, the worst first. It must run in under a minute, or nobody will use it.
4. **Write down the starting point.** With the first simple version, hybrid is probably *worse* than vectors alone.
5. **Find out why,** with one question that got worse. What did the word search find, and why is it so high in the list? Rank 1 of a bad list counts as much as rank 1 of a good one.
6. **Change one thing at a time,** and measure after each: words without meaning, codes in one piece, the title, how many words of the question must be there, weights, the constant of RRF. Write each result into a table in `docs/perf/relevance.md`, also the ones that did not help.
7. **Do not learn the exam by heart.** Write 20 questions of your own with other documents, and measure with these, too. If one set gets better and the other one worse, you have tuned for the test.
8. **Put it into the CI.** A pull request that makes nDCG worse by more than 0.02 fails.

**Expected behaviour:** the script prints three numbers, and the middle one of the README's table is no surprise any more.

**Done when**

- [ ] `docs/perf/relevance.md` has at least eight experiments, with two that failed
- [ ] The second set exists, and its number is within 0.1 of the first one
- [ ] You can explain one question that is still bad, and why you leave it like this
- [ ] `relevance.test.ts` passes

---

## M7 — One request, one story

**Objective:** "search was slow at 14:07" becomes one picture in one minute.

**Topics:** [Observability basics](../../12-monitoring/01-observability-basics/), [Distributed tracing](../../12-monitoring/07-distributed-tracing/), [OpenTelemetry](../../12-monitoring/08-opentelemetry/), [Log aggregation](../../12-monitoring/03-log-aggregation/)

### Steps

1. **Start the collector.** Services know only this one address. Where the data goes from there is not their business.
2. **Instrument the four services** with the OpenTelemetry SDK. Names: `askdocs-api`, `askdocs-worker`, `askdocs-indexer`, `askdocs-embedder`. FastAPI, httpx, SQLAlchemy or asyncpg and the Kafka client have ready instrumentations. Look at what each one records, before you trust it.
3. **Add your own spans** only where a decision is made: combining, checking rights, cutting. With numbers as attributes: how many results, how many removed.
4. **Carry the trace through the database.** The API ends its span with the `COMMIT`. The worker takes the job 200 ms later, and the indexer gets an event from Debezium, who has never heard of your trace. How does the ID get there? The [data model](README.md#11-data-model) has a hint.
5. **Decide: child or link?** One event is one story, so it is a child. A group of 100 events belongs to 100 stories.
6. **Keep the right traces.** The collector waits until a trace is complete, and then decides: all errors, everything over 500 ms, and `TRACE_KEEP_PERCENT` of the rest. This needs all spans of a trace in *one* collector. What if you have two?
7. **Write the ID of the trace into every log line.** Send the logs to Loki with few labels: service, level, namespace. An ID as a label makes one stream for each request.
8. **Connect the three in Grafana:** from a metric to a trace (exemplars), from a trace to its logs.
9. **Look for secrets.** Which attribute contains the question of a person? The statement of a query, the body of a request, an error message?
10. **Practise.** Let a friend add 400 ms somewhere. You have five minutes, and no access to the code.

**Expected behaviour:** one trace with four services, from `PUT /documents/{document_id}` to the write into OpenSearch.

**Done when**

- [ ] A runbook "search is slow" with a screenshot of each step: metric, trace, log
- [ ] The policies of the collector have a test, or a script that shows them
- [ ] You know what tracing costs: p95 and CPU with and without it
- [ ] `tracing.test.ts` passes

---

## M8 — A promise and an alarm

**Objective:** a phone rings if people suffer, and stays silent if they do not.

**Topics:** [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/)

### Steps

1. **Take the [promise](README.md#the-promise),** and write the SLI as one ratio: bad searches ÷ all searches. Bad is a `5xx`, or slower than 500 ms. A `422` is not bad. Is a `degraded: true` bad? Decide, and write it down.
2. **Make sure that 500 ms is a bound** in your histogram.
3. **Write recording rules** for the windows 5m, 30m, 1h and 6h, with the names `slo:search_bad:ratio_rate5m` and so on.
4. **Write two alerts:** `SearchBudgetFastBurn` (14.4 times too fast, over 1h and 5m, severity `page`), and `SearchBudgetSlowBurn` (6 times, over 6h and 30m, severity `ticket`). Calculate on paper: after how long is the whole budget gone at 14.4 times?
5. **Think about silence.** If nobody searches, the ratio is 0 ÷ 0. If the API is dead, there are no numbers at all. Which alert catches this?
6. **Test the rules** with `promtool test rules`: a fire, a short spark that must not ring, and a slow leak.
7. **Add the second promise,** freshness, in the same way.
8. **Write a runbook** for each alert, and link it in `runbook_url`. First line: how do I see whether it is true? Second line: how do I stop the pain?
9. **Build one dashboard:** the budget that is left, the burn rate, and below the four usual numbers for each service.
10. **Start a fire** with a Chaos Mesh experiment that cuts the API off from OpenSearch. Measure the time until the phone rings.

**Expected behaviour:** OpenSearch is gone. The alarm comes within three minutes, and ends soon after the repair.

**Done when**

- [ ] `promtool test rules` runs in the CI
- [ ] Killing one pod of the embedder does not ring
- [ ] ADR written: why 99.5%, and what you do when the budget is gone
- [ ] `slo.test.ts` passes, once also with the fault commands

---

## M9 — Break it on purpose

**Objective:** you know what happens when each part dies, because you have seen it.

**Topics:** [Chaos engineering](../../14-production-engineering/07-chaos-engineering/), [Disaster recovery](../../14-production-engineering/06-disaster-recovery/), [End-to-end tests](../../13-testing/07-end-to-end-tests/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/)

### Steps

**Load**

1. **Write the k6 scripts** for the [targets](README.md#9-performance-targets) with the seed data. Use real questions, and not one question 50 times: caches lie.
2. **Find the first thing that is full.** It is probably the CPU of the embedder. Give it an HPA, and watch it grow and shrink. How long does a new pod need until it helps?

**Chaos**

3. **Make a table:** each system in a row, and "what do people notice?" as a guess. Fill it in *before* the experiments.
4. **Write each experiment down first:** the steady state in numbers, the hypothesis, how much may break, and when you stop. Then the manifest for Chaos Mesh.
5. **Kill the embedder** under load. Hypothesis: no failed search, `degraded: true`, p95 under 500 ms.
6. **Make OpenSearch slow,** by 300 ms, and not dead. Slow is much worse than dead. Does the API run out of connections?
7. **Cut the indexer off** from Redpanda for ten minutes. Hypothesis: nothing is lost, and the delay is back to normal within two minutes.

**Disaster**

8. **Delete the index.** On purpose, with a clock. Bring it back from PostgreSQL, with saved vectors. Write RTO and RPO into `docs/dr/`. Then do it without saved vectors, and compare.
9. **Do the same with the event log:** Redpanda is empty, and the slot is gone. What is the shortest right way?
10. **Restore PostgreSQL** from a backup of last night. Now the index is *newer* than the truth. What does search show, and how do you repair it?

**Deployment**

11. **Deploy at 100 requests per second** without a failed one. If some fail, look at the seconds after SIGTERM: who still sends requests to a pod that is leaving?
12. **Have a game day** with a friend who breaks something. Write the timeline and a postmortem without blame.

**Expected behaviour:** the table from step 3 is wrong in at least two places. These two are the reason for this milestone.

**Done when**

- [ ] `docs/perf/` has the results of the load, with p50, p95, p99, errors and the CPU of each service
- [ ] Three experiments with hypothesis and result, and at least one repair that came out of them
- [ ] `docs/dr/` has RTO and RPO as measured numbers
- [ ] `resilience.test.ts` passes with all of its commands

---

## M10 — From nothing to everything

**Objective:** somebody else can bring it all to life, and change it without fear.

**Topics:** [Infrastructure as code](../../11-devops/10-infrastructure-as-code/), [Continuous delivery](../../11-devops/09-continuous-delivery/)

### Steps

1. **Describe with Terraform** what you clicked or scripted: the cluster, the topics of Redpanda, and the realm of Keycloak with its clients. State stays on your machine, and not in Git: it contains secrets.
2. **Check that nothing is left:** `terraform plan` after `apply` shows no changes. Then change a topic by hand, and look at the plan again.
3. **Decide on a border.** What belongs to Terraform, what to Helm, and what to `make`? Two tools that own the same thing will fight.
4. **Build the pipeline:** lint, types, tests, relevance, images, scan, chart, and a kind cluster in the CI with the acceptance tests that need no commands. Can you stay under 10 minutes? What do you move to the night?
5. **Tag images with the commit,** and never with `latest`. Deploy by digest.
6. **Order the migrations.** They run as a job before the new version. The old version still runs at this moment, so every migration must fit both.
7. **Make the way back short.** `helm rollback` must work, also after a migration and with a new index. Try it.
8. **Write the README** for the person who comes after you: start, stop, the most important picture, and where the runbooks are.
9. **Give it to a friend** with a clean machine, and be silent.

**Expected behaviour:** `make down && make up && make seed` before lunch, and everything is back after it.

**Done when**

- [ ] `terraform plan` shows no changes, and the plan is attached to pull requests
- [ ] A rollback was done under load
- [ ] A friend started everything without asking you, or the README became better
- [ ] All acceptance files pass on a fresh cluster

---

← [Project brief](README.md) · [Hints](hints.md) →
