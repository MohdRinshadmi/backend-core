# AskDocs — Acceptance Tests

> These tests call your cluster from outside, through the gateway. They do not know or care that it is written in Python.

## Run them

Start your cluster, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
export BASE_URL=http://localhost:8080
export RECEIVER_HOST=host.docker.internal

# everything
npx tsx --test --test-concurrency=1 "16-capstone/11-askdocs-fastapi/acceptance/*.test.ts"

# one milestone
npx tsx --test 16-capstone/11-askdocs-fastapi/acceptance/cdc.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "http://localhost:8080"`.

**The tests play the wiki.** They start a small server on your machine, and your worker must reach it from inside of the cluster. `RECEIVER_HOST` is the name of your machine as the cluster sees it. With Docker Desktop, this is `host.docker.internal`. On Linux, see the [hints for M1](../hints.md#m1-the-cluster). The same name must be in `SOURCE_HOSTS`, and your firewall must let it through.

**One file after the other** (`--test-concurrency=1`): some files measure times.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1 | Gateway, errors, tokens, spaces and groups |
| [ingestion.test.ts](ingestion.test.ts) | M2 | Documents, syncs, retries, dead letters, a feed that breaks off, mass deletion |
| [cdc.test.ts](cdc.test.ts) | M3 | Five seconds, order, deletions, 100 at once, an indexer that was away |
| [hybrid-search.test.ts](hybrid-search.test.ts) | M4 | Codes, meanings, one passage for each document, a new index without a pause |
| [permissions.test.ts](permissions.test.ts) | M5 | Every route and role, full lists, rights that end at once, restricted documents |
| [relevance.test.ts](relevance.test.ts) | M6 | nDCG@10 and recall@10 with 75 documents and 31 questions |
| [tracing.test.ts](tracing.test.ts) | M7 | One trace over all services, nothing private in it, logs with its ID |
| [slo.test.ts](slo.test.ts) | M8 | Recording rules, two alerts, a fire that rings |
| [resilience.test.ts](resilience.test.ts) | M9, M10 | From the wiki to the answer, no embedder, no index, a deployment |

Tests of M2 and M3 use `POST /search`. For M3, a search with words is enough.

The judged set is in [relevance/](relevance/): `documents.json` and `judgments.json`. In the second one, 3 means "answers the question", and 1 means "is related".

## What the tests create in Keycloak

They use the admin account of your *test* Keycloak to create people and three clients: `askdocs-tests`, `askdocs-tests-short` (tokens for one second) and `askdocs-tests-other-audience` (tokens for the embedder). Your realm must exist. It needs nothing else for the tests.

## Your operator key

The tests send `only-for-acceptance-tests`, unless you set `OPERATOR_KEY`. For this key, your *test* service needs:

```text
OPERATOR_KEY_SHA256=77b235cabd886ab97aa904950335ccf807b2d294c7d2365e933be4fc23ce9524
```

Everybody can read this key here. Never use it anywhere else.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `RECEIVER_HOST` | `127.0.0.1` | ingestion, permissions, resilience: your machine, as seen from the cluster |
| `KEYCLOAK_URL` | `http://localhost:8180` | everything |
| `KEYCLOAK_REALM` | `askdocs` | everything |
| `KEYCLOAK_ADMIN`, `KEYCLOAK_ADMIN_PASSWORD` | `admin`, `admin` | everything |
| `OIDC_AUDIENCE` | `askdocs-api` | everything |
| `OPERATOR_KEY` | `only-for-acceptance-tests` | ingestion |
| `HTTP_TIMEOUT_MS` | `2000` | ingestion: the same value as for the worker |
| `TEMPO_URL`, `LOKI_URL` | `http://localhost:3200`, `http://localhost:3100` | tracing |
| `PROMETHEUS_URL` | `http://localhost:9090` | slo |
| `LOGS_CMD` | not set | foundation: prints the logs of all four services of the last minute |
| `APP_START_CMD` | not set | foundation: starts the API on your machine, for example `uv run --project ../askdocs python -m askdocs.api` |
| `INDEXER_STOP_CMD`, `INDEXER_START_CMD` | not set | cdc |
| `REINDEX_CMD` | not set | hybrid-search, resilience: builds a new index, switches to it, and *then* ends |
| `FAULT_ON_CMD`, `FAULT_OFF_CMD` | not set | slo: cuts the API off from OpenSearch |
| `EMBEDDER_STOP_CMD`, `EMBEDDER_START_CMD` | not set | resilience |
| `INDEX_DROP_CMD` | not set | resilience: **deletes the index of your test cluster** |
| `ROLLOUT_CMD` | not set | resilience: restarts the API, and waits until this is done |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

### Commands that fit a Helm chart in the namespace `askdocs`

```bash
K="kubectl --context kind-askdocs -n askdocs"
export LOGS_CMD="$K logs -l app.kubernetes.io/part-of=askdocs --all-containers --since=1m --tail=-1"
export INDEXER_STOP_CMD="$K scale deploy/indexer --replicas=0"
export INDEXER_START_CMD="$K scale deploy/indexer --replicas=1"
export EMBEDDER_STOP_CMD="$K scale deploy/embedder --replicas=0"
export EMBEDDER_START_CMD="$K scale deploy/embedder --replicas=1"
export REINDEX_CMD="$K exec deploy/indexer -- python -m askdocs.indexer reindex"
export INDEX_DROP_CMD="$K exec deploy/indexer -- python -m askdocs.indexer drop-index --yes"
export ROLLOUT_CMD="$K rollout restart deploy/api && $K rollout status deploy/api --timeout=240s"
export FAULT_ON_CMD="kubectl --context kind-askdocs apply -f ../askdocs/deploy/chaos/api-without-opensearch.yaml"
export FAULT_OFF_CMD="kubectl --context kind-askdocs delete -f ../askdocs/deploy/chaos/api-without-opensearch.yaml"
```

The names of the modules and files are examples. The context is always in the command, so that you never delete an index in the wrong cluster.

Run the files with commands on their own, because they stop something that the others need:

```bash
npx tsx --test 16-capstone/11-askdocs-fastapi/acceptance/resilience.test.ts
```

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| Network policies | `kubectl exec` into the embedder, and try to reach PostgreSQL |
| The embedder refuses a token for the API | Your own integration test. It cannot be reached from outside |
| A kill during a sync, or of Debezium and Redpanda | `kubectl delete pod --force` during a load, then your script that compares |
| The replication slot and its alarm | Stop Kafka Connect, and write a lot |
| Tail sampling with 10% | 1,000 quick searches with `TRACE_KEEP_PERCENT=10`, and count |
| The slow alert | `promtool test rules`. Nobody wants to wait for six hours |
| The targets with 100,000 passages | k6 with the seed data |
| The HPA | `kubectl get hpa -w` during the load |
| `terraform plan` without changes | Your pipeline |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own people and spaces, so you can run the suite again and again. It leaves data behind, also in Keycloak.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
