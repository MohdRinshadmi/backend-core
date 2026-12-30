# Project 11 — AskDocs

> "My notebook was taken from the train." The right page is called "Lost or stolen devices", and it contains neither "notebook" nor "train". And the page above it in the list is one that you are not allowed to see.

**Stack:** FastAPI, Python 3.15, PostgreSQL, Debezium, Redpanda, OpenSearch, a local embedding model, Kubernetes, OpenTelemetry · **Level:** Advanced · **Milestones:** 10

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract, with the table of rights and the rules for a wiki |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished cluster, and a judged set of 75 documents and 31 questions |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

AskDocs answers questions of employees with passages from the documents of the company. Documents are written in AskDocs, or are read from a wiki.

It is four services and not one, because four things grow differently: requests of people, reading of foreign wikis, writing into an index, and a model that eats CPU.

Three things make it hard. People ask with other words than the author, so you need words *and* meaning, and a number that proves that this is better. The index is a copy, so it must follow the database in the right order, after every crash. And a search engine is the best tool ever made for finding things that somebody should not see.

AskDocs does not write answers with a language model. It finds the right passage. If this part is wrong, the most beautiful answer on top of it is wrong, too.

## 2. A day with AskDocs

- A new colleague asks "how do I get reimbursed". The page is called "Getting your money back".
- An engineer asks "E-4171". There are also E-4711, E-4117 and E-4741.
- The wiki answers `503` for 20 minutes, in the middle of a sync of 9,000 pages.
- One morning, the feed of the wiki is empty. Nobody has deleted 9,000 pages.
- Somebody changes a document five times in three seconds.
- Rico leaves the project at 14:00. At 14:00:01, he searches for its name.
- The embedder has no memory left and dies. People go on searching.
- Somebody deletes the index. It was the wrong terminal.
- "Search was slow yesterday." Which of nine systems was it?

## 3. Who uses it

| User | Can |
|------|-----|
| Employee | Search, read what is shared with them, create spaces |
| Owner of a space | Decide who reads and writes, connect a wiki |
| Editor of a space | Write documents, restrict single ones |
| Operator | See pages that could not be read, and try them again |

## 4. Real-world analogy

**A library with two librarians.**

The books stand on the shelves (**PostgreSQL**). Nobody walks along the shelves to find something. There is a catalogue (**the index**), and it is only a copy: if it burns, you write it again from the books.

One librarian knows every *word* in the catalogue. Ask for "E-4171", and you have it in a second. Ask for "something sad about the sea", and there is only a shrug (**keyword search**). The other one has read everything and knows what books are *about*, but mixes up numbers (**semantic search**). If you ask both and put their lists together carefully, you get better advice than from each one alone. If you do it carelessly, the first one's bad guesses push out the good ones of the second.

Some shelves are locked. A good librarian does not say "there are four more books about you, but I may not show them" (**permissions**).

And whenever a book is exchanged, somebody has to change the catalogue. Not when they feel like it, but by going through the delivery notes, one after the other, with a finger on the last line (**change data capture**).

## 5. Scope

- Documents with versions, in spaces with owners, editors, readers and groups
- Reading wikis, with retries, dead letters and protection from mass deletion
- An index that follows PostgreSQL with Debezium
- Hybrid search with a model that runs on your own machine
- Rights that are checked twice, and taken away at once
- A judged set, and numbers for each change of the ranking
- Traces, logs and metrics that belong together, an SLO with alarms
- A kind cluster, load, chaos, and an index that is built again

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Answers from a language model | Needs a model that costs money or a large GPU. The passages from `POST /search` are exactly what you would give to it |
| PDF and Office files | Reading them is a project of its own. Markdown, HTML and text show all problems of the pipeline |
| Object storage | Practised in [DocDrop](../05-docdrop-express/) and [LearnLoop](../09-learnloop-nestjs/). A text of 200 KB can live in PostgreSQL |
| Login pages | Keycloak does this. Practised in [HireHub](../07-hirehub-nestjs/) |
| Training your own model | Measure first what a ready one can do |
| Many languages | The judged set is English. With a multilingual model, this is a good extension |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | A document is saved before the answer, and processed after it. Its status says which version search knows |
| F2 | A wiki is read politely. Pages that have not changed are not read again |
| F3 | Temporary errors are tried again, for more than one hour. What still fails can be seen and replayed. It never stops the others |
| F4 | A broken or empty feed deletes nothing |
| F5 | A change is searchable within 5 seconds. An old event never overwrites a newer version |
| F6 | After a crash of any part, nothing is missing in the index, without help from people |
| F7 | A search uses words and meaning, and gives one passage for each document |
| F8 | Without the embedder, search goes on with words, and says so |
| F9 | Nobody finds a document that they may not read. Nobody learns that it exists |
| F10 | A right that is taken away is gone when the answer comes |
| F11 | A new index is built and switched on without a failed search and without a lost change |
| F12 | Every request can be followed through all services |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), with [section 11](../BASELINE.md#11-advanced-projects-only), and:

- PostgreSQL is the only truth. The index, the event log and all vectors in the index can be deleted.
- The model is a part of the image. No service loads anything from the internet when it starts.
- Only the API can be reached from outside. The embedder accepts only tokens that were made for the embedder.
- API, worker, indexer and embedder can each run with several copies.
- Without OpenSearch, everything except search works. Without the wiki, everything except a sync works.
- No question and no text appears in logs, traces or metrics.

### The promise

| | |
|---|---|
| **SLI** | Part of `POST /search` that is good: no `5xx`, and faster than 500 ms, measured at the API |
| **SLO** | 99.5% in 28 days. The budget is 0.5%, which is 3 hours and 21 minutes without any search |
| **Freshness** | 99% of changes are searchable within 5 seconds |

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets), but with **6 vCPU and 12 GB** for Docker, because nine systems share them.

| Requirement | Target | Measurement |
|---|---|---|
| `POST /search`, hybrid, 50 req/s | p95 under 500 ms, p99 under 1 s | k6, 5 min |
| The same without the embedder | p95 under 300 ms, with `degraded: true` | k6 during the chaos experiment |
| From "saved" to "found", one document | p95 under 5 s | Metrics of the indexer |
| Relevance, hybrid | nDCG@10 at least 0.80, and better than each half | `relevance.test.ts` |
| First index of all seed data | under 60 min | The log of the indexer |
| New index from saved vectors | under 10 min | `docs/dr/` |
| Recovery after a deleted index | RTO 15 min, RPO 0 | The drill in [M9](milestones.md#m9--break-it-on-purpose) |
| Deployment at 100 req/s | 0 failed requests | `resilience.test.ts` |
| Seed data | 20,000 documents, 100,000 passages, 500 spaces, 2,000 people | Count query |

### Is 0.80 realistic?

These numbers were measured with the judged set of this project, a simple BM25, and two small models that run on a CPU:

| Search | all-MiniLM-L6-v2 | bge-small-en-v1.5 |
|---|---|---|
| Only words | 0.41 | 0.41 |
| Only meaning | 0.86 | 0.84 |
| Both, combined in the first way that comes to mind | **0.65** | **0.64** |
| Both, combined with care | **0.90** | **0.86** |

Look at the third line. Adding a second search made the result *worse*. [M6](milestones.md#m6--a-number-instead-of-an-opinion) is about the way from the third line to the fourth.

## 10. Architecture

```mermaid
flowchart LR
  user([People]) --> gate[Gateway]
  kc[Keycloak] -.->|tokens| user
  subgraph cluster [kind cluster]
    gate --> api[api]
    api --> pg[(PostgreSQL<br/>documents, rights, passages, vectors)]
    api -->|question| emb[embedder<br/>local model]
    api --> os[(OpenSearch<br/>words and vectors)]
    worker[worker<br/>reads, cuts] --> pg
    pg -->|WAL| dbz[Debezium]
    dbz --> rp[[Redpanda]]
    rp --> idx[indexer]
    idx --> emb
    idx --> pg
    idx --> os
  end
  wiki([Wikis]) --> worker
  api & worker & idx & emb -.->|OTLP| otel[Collector] -.-> tempo[Tempo] & loki[Loki] & prom[Prometheus]
```

| Service | Does | Scales with |
|---------|------|-------------|
| `api` | HTTP, rights, combining the results | Requests |
| `worker` | Reads wikis, cleans text, cuts it into passages. Takes jobs from PostgreSQL | Documents that wait |
| `indexer` | Follows the events, asks for vectors, writes into OpenSearch | Partitions of the topic |
| `embedder` | Text in, vectors out. Knows nothing else | CPU |

These are four entry points of one repository with one lockfile. The embedder has an image of its own, because the model is large.

### Who is allowed to be wrong?

| System | May be wrong | Why this is fine |
|--------|--------------|------------------|
| PostgreSQL | never | Everything else is made from it |
| Index, about text | for 5 seconds | Somebody finds the old version |
| Index, about rights | for 5 seconds, but only in one direction | A new right may come late. A right that is gone is checked again in PostgreSQL, before the answer |
| Tokens, about groups | they contain none | A token lives for minutes. A right can end now |

## 11. Data model

```mermaid
erDiagram
  USERS }o--o{ GROUPS : "is member of"
  SPACES ||--o{ GRANTS : has
  SPACES ||--o{ DOCUMENTS : contains
  SPACES ||--o{ SOURCES : reads
  SOURCES ||--o{ SYNCS : runs
  DOCUMENTS ||--o{ DOCUMENT_READERS : "is restricted to"
  DOCUMENTS ||--o{ PASSAGES : "is cut into"
  DOCUMENTS ||--|| INDEX_STATE : "is known to search as"
  EMBEDDINGS ||--o{ PASSAGES : "belongs to the text of"
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `documents` | `space_id`, `title`, `content`, `version`, `revision`, `restricted`, `deleted_at`, `traceparent` | `version` and `revision` only grow |
| `passages` | `document_id`, `version`, `number`, `heading`, `text`, `text_hash` | Key `(document_id, version, number)` |
| `embeddings` | `model`, `text_hash`, `vector` | Key `(model, text_hash)`. The same text is calculated once |
| `index_state` | `document_id`, `searchable_version` | **Not** in the publication of Debezium |
| `grants` | `space_id`, `type`, `principal_id`, `role` | One for each principal in a space |
| `document_readers` | `document_id`, `type`, `principal_id` | |
| `jobs` | `kind`, `payload`, `run_at`, `attempts`, `locked_until` | |
| `syncs`, `dead_letters` | see the contract | One running sync for each source |

Why two numbers? `version` is for people and changes with the text. `revision` is for the index and changes with everything that search must know: a finished text, a new list of readers, a deletion.

Why is `searchable_version` in a table of its own? Because the indexer writes it. If this change went into the event log, the indexer would hear about its own work, and write again.

## 12. Important sequences

### From "saved" to "found"

```mermaid
sequenceDiagram
  participant A as api
  participant DB as PostgreSQL
  participant W as worker
  participant K as Debezium and Redpanda
  participant I as indexer
  participant E as embedder
  participant S as OpenSearch
  A->>DB: document version 3, and a job, in one transaction
  A-->>A: 202, status processing
  W->>DB: take the job
  W->>W: clean, cut into passages
  W->>DB: passages of version 3 and a new revision, if 3 is still the newest
  DB->>K: change, key = ID of the document
  K->>I: event
  I->>DB: passages and vectors that exist already
  I->>E: only the new texts
  I->>DB: save the vectors
  I->>S: passages with the revision as external version, delete the rest
  I->>DB: searchable_version = 3
  I->>K: commit the offset. Always last
```

### A search

```mermaid
sequenceDiagram
  participant P as Person
  participant A as api
  participant DB as PostgreSQL
  participant E as embedder
  participant S as OpenSearch
  P->>A: question
  par
    A->>DB: which spaces and groups?
  and
    A->>E: vector of the question, 150 ms at most
  end
  A->>S: words and vector, both only in these spaces
  S-->>A: the best 50 of each
  A->>A: combine, one passage for each document
  A->>DB: may this person still read these 20?
  A-->>P: 10 passages
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `POST /search` | everybody | Find passages |
| `GET /me`, `POST /groups`, `PUT /groups/{group_id}/members/{user_id}`, `DELETE /groups/{group_id}/members/{user_id}` | everybody | People and groups |
| `POST /spaces`, `GET /spaces`, `GET /spaces/{space_id}` | everybody | Spaces |
| `GET /spaces/{space_id}/grants`, `PUT /spaces/{space_id}/grants` | owner | Rights |
| `POST /spaces/{space_id}/documents`, `GET /spaces/{space_id}/documents`, `GET /documents/{document_id}`, `GET /documents/{document_id}/content`, `PUT /documents/{document_id}`, `DELETE /documents/{document_id}` | editor, reader | Documents |
| `PUT /documents/{document_id}/readers` | editor | Restrict one document |
| `POST /spaces/{space_id}/sources`, `POST /sources/{source_id}/syncs`, `GET /syncs/{sync_id}` | owner, reader | Wikis |
| `GET /operations/dead-letters`, `POST /operations/dead-letters/{dead_letter_id}/replay` | operator | Repair |
| `GET /healthz`, `GET /readyz`, `GET /version` | nobody | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| Search finds a document of others | Filter in the query, *and* a check in PostgreSQL before the answer |
| Hints: a number of results, a slow answer, a suggestion | No total, no "some results are hidden". The filter is a part of both searches |
| A token for another service | `aud`, `iss`, signature and time are checked. `alg` comes from your configuration, and not from the token |
| A service is taken over | Each service has its own user in PostgreSQL. The embedder has no access to any database. Network policies allow only the arrows of the picture |
| A wiki address that points into the cluster | A list of allowed hosts, also for each page and each redirect. See [SSRF](../../08-security/07-ssrf/) |
| HTML from a wiki with scripts | Only text is kept. It is sent as JSON, and never as HTML |
| A page of 2 GB, or a feed without an end | Limits for bytes, pages and time |
| Someone reads the questions of colleagues | "How do I report my boss" is personal. Questions are not in logs, traces or metrics |
| A model file from the internet | Pinned by its hash, loaded when the image is built, in a format that cannot contain code |

## 15. Infrastructure

A kind cluster with four services of your own, and with PostgreSQL, Keycloak, Redpanda, Kafka Connect with Debezium, OpenSearch, Envoy Gateway, the OpenTelemetry Collector, Tempo, Loki, Prometheus, Grafana and Chaos Mesh. Versions are in the [baseline](../BASELINE.md#1-versions). In addition: Envoy Gateway 1.10.1. No cloud account is needed.

The old standard Ingress NGINX is retired. So this project uses the Gateway API of Kubernetes, and Envoy Gateway behind it.

| Address on your machine | System |
|---|---|
| `http://localhost:8080` | The gateway, and behind it only `api` |
| `http://localhost:8180` | Keycloak |
| `http://localhost:9090`, `:3000`, `:3100`, `:3200` | Prometheus, Grafana, Loki, Tempo |

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 02 | [OAuth 2](../../02-authentication-authorization/06-oauth2/), [RBAC, ABAC and ReBAC](../../02-authentication-authorization/11-access-control-models/) |
| 04 | [CAP and consistency models](../../04-databases/07-cap-and-consistency/) |
| 06 | [Kafka and event logs](../../06-backend-architecture/06-kafka/) |
| 07 | [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/) |
| 08 | [Broken access control](../../08-security/08-broken-access-control/) |
| 09 | [Retries and dead letters](../../09-background-processing/04-retries-and-dead-letters/) |
| 10 | [Elasticsearch](../../10-search-file-handling/08-elasticsearch/), [Keeping the index in sync](../../10-search-file-handling/09-keeping-the-index-in-sync/), [Relevance and semantic search](../../10-search-file-handling/10-relevance-and-semantic-search/) |
| 11 | [Kubernetes basics](../../11-devops/04-kubernetes-basics/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/), [Infrastructure as code](../../11-devops/10-infrastructure-as-code/) |
| 12 | [Observability basics](../../12-monitoring/01-observability-basics/), [Log aggregation](../../12-monitoring/03-log-aggregation/), [Distributed tracing](../../12-monitoring/07-distributed-tracing/), [OpenTelemetry](../../12-monitoring/08-opentelemetry/), [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/) |
| 13 | [End-to-end tests](../../13-testing/07-end-to-end-tests/) |
| 14 | [Disaster recovery](../../14-production-engineering/06-disaster-recovery/), [Chaos engineering](../../14-production-engineering/07-chaos-engineering/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- One of the FastAPI projects: [ClinicBook](../01-clinicbook-fastapi/) is the best preparation
- 6 vCPU and 12 GB of memory for Docker, and 30 GB of disk
- `uv`, Docker, `kubectl`, `kind`, `helm`, `terraform`, `k6`
- No knowledge about machine learning. [hints.md](hints.md#embeddings-in-ten-lines) has the ten lines that you need

If your machine is smaller, leave out Chaos Mesh, Loki and Grafana until M7. Before that, nobody needs them.

## 18. Set up

1. Create an empty repository outside this course, for example `askdocs/`.
2. Copy [openapi.yaml](openapi.yaml) into it.
3. Follow [milestone M1](milestones.md#m1--four-services-and-one-door). It ends with a cluster that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Used by | Meaning | Production | For the acceptance tests |
|---|---|---|---|---|
| `DATABASE_URL` | api, worker, indexer | PostgreSQL, a user for each service | required, secret | Secret |
| `OIDC_ISSUER` | api, embedder | Must be the same text as `iss` in the token | required | `http://localhost:8180/realms/askdocs` |
| `OIDC_JWKS_URL` | api, embedder | The same Keycloak, as seen from the cluster | required | in the cluster |
| `OIDC_AUDIENCE` | api, embedder | Who a token must be for | `askdocs-api`, `askdocs-embedder` | the same |
| `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | api, indexer | For tokens for the embedder | required, secret | Secret |
| `OPERATOR_KEY_SHA256` | api | SHA-256 of the key of the operators, in hex | required, secret | see [acceptance](acceptance/README.md#your-operator-key) |
| `OPENSEARCH_URL` | api, indexer | | required | in the cluster |
| `SEARCH_TIMEOUT_MS` | api | For OpenSearch | `400` | `400` |
| `EMBEDDER_URL` | api, indexer | | required | in the cluster |
| `EMBEDDER_TIMEOUT_MS` | api | Then the search goes on with words | `150` | `150` |
| `EMBEDDING_MODEL` | embedder, indexer | Name and version | required | your choice |
| `KAFKA_BROKERS` | indexer | | required | in the cluster |
| `SOURCE_HOSTS` | api, worker | Hosts of wikis, with commas | required | `host.docker.internal` |
| `SYNC_CONCURRENCY` | worker | Requests to one wiki at the same time | `4` | `4` |
| `HTTP_TIMEOUT_MS` | worker | For one page, from the first byte to the last | `10000` | `2000` |
| `RETRY_DELAYS_MS` | worker | Waiting times between the attempts | `10000,60000,300000,1800000,3600000` | `300,600,1200` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | all | The collector | required | in the cluster |
| `TRACE_KEEP_PERCENT` | collector | Normal traces that are kept. Errors and slow ones always are | `10` | `100` |
| `CORS_ORIGINS` | api | Origins of the web app | required | `http://localhost:5173` |
| `APP_ENV` | all | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
make up          # cluster, systems, services, realm, connector. From nothing, in under 15 minutes
make test        # your own tests
make seed        # the amount of data from section 9
make reindex     # a new index, without a pause
make down
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8080 RECEIVER_HOST=host.docker.internal \
  npx tsx --test --test-concurrency=1 "16-capstone/11-askdocs-fastapi/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables, and for running one milestone at a time.

## 20. When you are done

- You can delete the index in front of others, and say how long it takes until it is back.
- You can take a right away, and nobody can find a moment in which search does not know it.
- You can show one trace that goes through a database, an event log and four services.
- You can say what a change of the ranking brought, with a number and with the questions that became worse.
- You can stop the embedder, and nobody calls you.

---

← [ParkPulse](../10-parkpulse-gin/) · [Build it: milestones](milestones.md) →
