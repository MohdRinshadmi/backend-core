# FlashCart — Acceptance Tests

> These tests call your cluster from outside, through the gateway. They play the customers, the identity service and the bank.

## Run them

Start your cluster, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
export BASE_URL=http://localhost:8080
export RECEIVER_HOST=host.docker.internal

# everything
npx tsx --test --test-concurrency=1 "16-capstone/12-flashcart-express/acceptance/*.test.ts"

# one milestone
npx tsx --test 16-capstone/12-flashcart-express/acceptance/saga.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "http://localhost:8080"`.

**The tests are the bank.** They answer on port 18112 of your machine, and your service `payments` must reach it from inside of the cluster: `PAYMENT_PROVIDER_URL=http://host.docker.internal:18112`. Set `RECEIVER_HOST` to anything but `127.0.0.1`, or the bank listens only to your own machine. On Linux, see the [hints of AskDocs](../../11-askdocs-fastapi/hints.md#m1-the-cluster) for the name of your machine. Between two test files, the bank is away. Your service must survive this.

**One file after the other** (`--test-concurrency=1`): there is only one bank.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1 | Gateway, tokens, limits, products and sales |
| [reservations.test.ts](reservations.test.ts) | M2 | 200 people for 10 pieces, limits, one key, expiry. Two tests need M4 |
| [hot-key.test.ts](hot-key.test.ts) | M3 | F5, an answer that is one second old, the last piece |
| [saga.test.ts](saga.test.ts) | M4 | The way forward and back, lost answers, the last moment |
| [outbox.test.ts](outbox.test.ts) | M5 | Form of the messages, repeats, broken ones, crashes |
| [circuit-breaker.test.ts](circuit-breaker.test.ts) | M6 | Declined cards, a slow bank, no bank |
| [load-shedding.test.ts](load-shedding.test.ts) | M7 | A steady rate, one ticket each, 1,000 orders at once |
| [slo.test.ts](slo.test.ts) | M9 | One trace over five services, rules, an alarm that rings |
| [resilience.test.ts](resilience.test.ts) | M10 | A whole sale, a slower bank, dead pods, a deployment |

M8 has no file, because contract tests live in your repository.

## Keys for the tests

The tests sign tokens for thousands of customers themselves. Your *test* cluster must believe them:

```text
AUTH_ISSUER=https://id.flashcart.test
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
| `BASE_URL` | `http://localhost:8080` | everything |
| `RECEIVER_HOST` | `127.0.0.1` | Everything with the bank, see above |
| `AUTH_ISSUER` | `https://id.flashcart.test` | everything |
| `OPERATOR_KEY` | `only-for-acceptance-tests` | everything |
| `PAYMENT_PROVIDER_PORT`, `PAYMENT_API_KEY` | `18112`, `fakepay-test-key` | Everything with the bank |
| `RESERVATION_SECONDS`, `ADMISSION_SECONDS`, `BREAKER_OPEN_MS` | the values for tests from the [README](../README.md#18-set-up) | The same values as for the services |
| `REDPANDA_PROXY_URL`, `TOPIC_PARTITIONS` | `http://localhost:18082`, `6` | outbox |
| `TEMPO_URL`, `PROMETHEUS_URL` | `http://localhost:3200`, `http://localhost:9090` | slo |
| `LOGS_CMD` | not set | foundation: prints the logs of all services of the last minute |
| `APP_START_CMD` | not set | foundation: starts the gateway on your machine, for example `node --env-file=../flashcart/.env.test ../flashcart/services/gateway/dist/main.js` |
| `REDIS_WIPE_CMD` | not set | reservations: **deletes everything in Redis of your test cluster** |
| `REDIS_COMMANDS_CMD` | not set | hot-key: prints `INFO stats` |
| `ORDERS_KILL_CMD` | not set | outbox: kills all copies of `orders` at once |
| `BROKER_STOP_CMD`, `BROKER_START_CMD` | not set | outbox: the second one must wait until Redpanda is ready |
| `PODS_KILL_CMD` | not set | resilience: kills one copy of each of the five services |
| `ROLLOUT_CMD` | not set | resilience: restarts all services, and waits until this is done |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

### Commands that fit a Helm chart in the namespace `flashcart`

```bash
K="kubectl --context kind-flashcart -n flashcart"
export LOGS_CMD="$K logs -l app.kubernetes.io/part-of=flashcart --all-containers --since=1m --tail=-1"
export REDIS_WIPE_CMD="$K exec statefulset/redis -- redis-cli FLUSHALL"
export REDIS_COMMANDS_CMD="$K exec statefulset/redis -- redis-cli INFO stats"
export ORDERS_KILL_CMD="$K delete pod -l app=orders --force --grace-period=0"
export BROKER_STOP_CMD="$K scale statefulset/redpanda --replicas=0"
export BROKER_START_CMD="$K scale statefulset/redpanda --replicas=1 && $K rollout status statefulset/redpanda --timeout=120s"
export ROLLOUT_CMD="$K rollout restart deploy && $K rollout status deploy/orders --timeout=240s && $K rollout status deploy/inventory --timeout=240s && $K rollout status deploy/gateway --timeout=240s"
export PODS_KILL_CMD="bash ../flashcart/tools/kill-one-of-each.sh"
```

The names are examples. The context is always in the command, so that you never wipe the wrong Redis. Put longer commands into a script, as for `PODS_KILL_CMD`.

Run the files with commands on their own:

```bash
npx tsx --test 16-capstone/12-flashcart-express/acceptance/outbox.test.ts
```

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| A crash between two exact lines | Your own integration tests, with a function that stops the process at a named point |
| Tokens and network policies inside | `kubectl exec` into one service, and call another one |
| Contract tests | Your CI |
| The CPU of Redis at 20,000 questions per second | Your script for the stock module |
| 2,000 orders per second | k6 with `make sale` |
| The HPA | `kubectl get hpa -w` during the load |
| The slow alert, and a night without orders | `promtool test rules` |
| The loss of all topics | The drill in [M10](../milestones.md#m10--the-sale) |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml), and the messages are in [asyncapi.yaml](../asyncapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own customers, products and sales, so you can run the suite again and again. It leaves data behind.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
