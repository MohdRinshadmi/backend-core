# RideNow — Acceptance Tests

> These tests call your cluster from outside, through the gateway. They play riders, drivers with moving phones, the identity service, and somebody who writes nonsense into Kafka.

## Run them

Start your cluster, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
export BASE_URL=http://localhost:8080

# everything
npx tsx --test --test-concurrency=1 "16-capstone/14-ridenow-gin/acceptance/*.test.ts"

# one milestone
npx tsx --test 16-capstone/14-ridenow-gin/acceptance/matching.test.ts
```

In PowerShell, set the variable first: `$env:BASE_URL = "http://localhost:8080"`.

**Every test has its own city,** somewhere in the world. So tests do not take each other's cars, and you can run the suite again and again. A test that begins in the middle of an ocean is normal.

**One file after the other** (`--test-concurrency=1`): some limits depend on time, and commands need the cluster for themselves.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1 | The edge, tokens, roles, several pods, prices |
| [locations.test.ts](locations.test.ts) | M2 | Tickets, positions, bad clients, connections on all pods. Three tests need `GET /drivers/nearby` |
| [sharding.test.ts](sharding.test.ts) | M3 | Balance and movement of the ring, borders, a fifth shard |
| [matching.test.ts](matching.test.ts) | M4 | The closest car, offers in order, 20 riders for 10 cars, prices, deadlines |
| [trip-journey.test.ts](trip-journey.test.ts) | M5 | The whole ride, events, repeats, broken messages, crashes |
| [consistency.test.ts](consistency.test.ts) | M6 | One driver, age of positions, a shard that is cut off |
| [slo.test.ts](slo.test.ts) | M8 | Traces, logs, rules, an alarm that rings |
| [resilience.test.ts](resilience.test.ts) | M7, M9 | An evening, a deployment, dead pods, a dead shard |

M10 has no file. An incident cannot be tested from outside, only practised.

## Keys for the tests

The tests sign tokens for riders and drivers themselves. Your *test* cluster must believe them:

```text
AUTH_ISSUER=https://id.ridenow.test
AUTH_JWKS={"keys":[{"kty":"EC","x":"FY2W0pa9OUUwF1_lrJPZUJZbemaSSMD38fCRXodHr6A","y":"OUsdjhWYTKqt44se4xnyNJM_YbYUpayXeojo-qMD1d0","crv":"P-256","kid":"acceptance-tests","use":"sig","alg":"ES256"}]}
```

For operators, they send `only-for-acceptance-tests`, unless you set `OPERATOR_KEY`:

```text
OPERATOR_KEY_SHA256=77b235cabd886ab97aa904950335ccf807b2d294c7d2365e933be4fc23ce9524
```

Everybody can read the private key in [helpers.ts](helpers.ts), and this operator key. Never use them anywhere else.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | Everything. It must begin with `http:`, because one test speaks WebSocket by hand |
| `AUTH_ISSUER`, `OPERATOR_KEY` | see above | everything |
| `OFFER_SECONDS`, `SEARCH_SECONDS`, `QUOTE_SECONDS`, `LOCATION_TTL_SECONDS`, `HEARTBEAT_SECONDS` | the values for tests from the [README](../README.md#18-set-up) | The same values as for the services |
| `REDPANDA_PROXY_URL`, `TOPIC_PARTITIONS` | `http://localhost:18082`, `6` | trip-journey |
| `TEMPO_URL`, `LOKI_URL`, `PROMETHEUS_URL` | `http://localhost:3200`, `:3100`, `:9090` | slo |
| `LOGS_CMD` | not set | foundation: prints the logs of all services of the last minute |
| `APP_START_CMD` | not set | foundation: starts the edge on your machine, with a complete environment |
| `SHARD_ADD_CMD`, `SHARD_REMOVE_CMD` | not set | sharding: add a fifth shard to the ring, and remove it again |
| `SLOW_ON_CMD`, `SLOW_OFF_CMD` | not set | matching, slo: all location shards answer 500 ms later, and normally again |
| `DISPATCH_KILL_CMD` | not set | trip-journey: kills all copies of `dispatch` at once |
| `BROKER_STOP_CMD`, `BROKER_START_CMD` | not set | trip-journey: the second one must wait until Redpanda is ready |
| `SHARDS_WIPE_CMD` | not set | consistency: **deletes everything in the location shards of your test cluster** |
| `SHARD_CUT_CMD`, `SHARD_HEAL_CMD` | not set | consistency: cut off the shard whose name is in `SHARD`, which the test sets |
| `ROLLOUT_CMD` | not set | resilience: restarts all services, and waits until this is done |
| `PODS_KILL_CMD` | not set | resilience: kills one copy of each of the five services |
| `SHARD_KILL_CMD` | not set | resilience: kills the pod of the shard in `SHARD` |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

### Commands that fit a Helm chart in the namespace `ridenow`

```bash
K="kubectl --context kind-ridenow -n ridenow"
export LOGS_CMD="$K logs -l app.kubernetes.io/part-of=ridenow --all-containers --since=1m --tail=-1"
export SLOW_ON_CMD="$K apply -f ../ridenow/deploy/chaos/slow-shards.yaml"
export SLOW_OFF_CMD="$K delete -f ../ridenow/deploy/chaos/slow-shards.yaml --ignore-not-found"
export DISPATCH_KILL_CMD="$K delete pod -l app=dispatch --force --grace-period=0"
export BROKER_STOP_CMD="$K scale statefulset/redpanda --replicas=0"
export BROKER_START_CMD="$K scale statefulset/redpanda --replicas=1 && $K rollout status statefulset/redpanda --timeout=120s"
export ROLLOUT_CMD="bash ../ridenow/tools/rollout.sh"
export PODS_KILL_CMD="bash ../ridenow/tools/kill-one-of-each.sh"
export SHARDS_WIPE_CMD="bash ../ridenow/tools/shards.sh wipe"
export SHARD_ADD_CMD="bash ../ridenow/tools/shards.sh add loc-4"
export SHARD_REMOVE_CMD="bash ../ridenow/tools/shards.sh remove loc-4"
export SHARD_CUT_CMD="bash ../ridenow/tools/shards.sh cut"
export SHARD_HEAL_CMD="bash ../ridenow/tools/shards.sh heal"
export SHARD_KILL_CMD="bash ../ridenow/tools/shards.sh kill"
```

The names are examples. The last three scripts find the name of the shard in `$SHARD`. Write the context into every `kubectl` in your scripts, so that you never wipe the wrong Redis.

Run the files with commands on their own:

```bash
npx tsx --test 16-capstone/14-ridenow-gin/acceptance/consistency.test.ts
```

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| A phone that never reads | Your own test in Go, with a small buffer for the socket |
| Work stops when the client goes away | The gauge from [M4](../milestones.md#m4--the-closest-car) |
| Calls are shared between pods of gRPC services | A metric with the name of the pod |
| A deadline that gets shorter | An integration test with two services |
| Network policies | `kubectl exec` into `pricing`, and try to reach PostgreSQL |
| 5,000 drivers, and the HPA | `make friday`, with `kubectl get hpa -w` next to it |
| Memory for each connection | `docs/perf/` |
| PostgreSQL is away | Your experiment in [M9](../milestones.md#m9--break-it-on-purpose) |
| A calm incident | Your friend with the envelopes |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml), and the messages are in [asyncapi.yaml](../asyncapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
