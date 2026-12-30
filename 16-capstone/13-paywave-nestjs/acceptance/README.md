# PayWave — Acceptance Tests

> These tests call your cluster from outside, through the gateway. They play the customers with their phones and passkeys, the operator, and the bank.

## Run them

Start your cluster, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer.

```bash
export BASE_URL=https://localhost:8443
export NODE_EXTRA_CA_CERTS=../paywave/certs/ca.pem
export RECEIVER_HOST=host.docker.internal

# everything
npx tsx --test --test-concurrency=1 "16-capstone/13-paywave-nestjs/acceptance/*.test.ts"

# one milestone
npx tsx --test 16-capstone/13-paywave-nestjs/acceptance/ledger.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "https://localhost:8443"`.

**The tests trust your CA** through `NODE_EXTRA_CA_CERTS`. Node reads it at the start, so set it before the command. If a test says `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, the file is wrong. Never turn the check off.

**The tests are the bank.** They answer on port 18113 of your machine, and your service `reconciler` must reach it from inside of the cluster: `BANK_URL=http://host.docker.internal:18113`. Set `RECEIVER_HOST` to anything but `127.0.0.1`, or the bank listens only to your own machine. On Linux, see the [hints of AskDocs](../../11-askdocs-fastapi/hints.md#m1-the-cluster) for the name of your machine. Between two test files, the bank is away. Your service must survive this.

**The tests have real passkeys.** [helpers.ts](helpers.ts) contains a small authenticator that signs like a phone. It uses the origin of `BASE_URL`.

**One file after the other** (`--test-concurrency=1`): there is only one bank.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1 | Accounts, sessions, input, doors for the bank and for operators |
| [mfa.test.ts](mfa.test.ts) | M2 | App, recovery codes, passkeys, the lock. Tests with "M3" in the name need the ledger |
| [ledger.test.ts](ledger.test.ts) | M3 | Races, two sides, snapshots, the past, random payments against a model |
| [projections.test.ts](projections.test.ts) | M4 | Reading your own writes, lag, a rebuild under load |
| [reconciliation.test.ts](reconciliation.test.ts) | M5 | Four kinds of differences, broken files, 50,000 lines, payouts |
| [mtls.test.ts](mtls.test.ts) | M6 | TLS, certificates with roles, a pod that must not get in, credentials that end |
| [encryption.test.ts](encryption.test.ts) | M7 | Dumps, a new key, life without Vault, people who leave |
| [slo.test.ts](slo.test.ts) | M8 | One trace, rules, an alarm that rings |
| [resilience.test.ts](resilience.test.ts) | M9, M10 | A good and a bad canary, a dead ledger, a restore |

## Keys for the tests

Operators send `only-for-acceptance-tests`, and the bank sends `only-for-the-acceptance-bank`, unless you set `OPERATOR_KEY` and `BANK_KEY`. Your *test* cluster needs their hashes:

```text
OPERATOR_KEY_SHA256=77b235cabd886ab97aa904950335ccf807b2d294c7d2365e933be4fc23ce9524
BANK_KEY_SHA256=175864d54f833b5d069d6cceda097c1966341ba51801c90fc62c3f5740e30ae4
```

Everybody can read these keys. Never use them anywhere else.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | Everything. Set it to `https://localhost:8443` |
| `NODE_EXTRA_CA_CERTS` | not set | everything |
| `RECEIVER_HOST` | `127.0.0.1` | Everything with the bank, see above |
| `OPERATOR_KEY`, `BANK_KEY` | see above | everything |
| `BANK_PORT`, `BANK_API_KEY` | `18113`, `fakebank-test-key` | reconciliation, encryption |
| `WEBAUTHN_ORIGIN` | the origin of `BASE_URL` | Everything with passkeys |
| `STEP_UP_ABOVE_MINOR`, `CONFIRMATION_SECONDS`, `MFA_LOCK_SECONDS`, `RECIPIENT_MISSES_PER_HOUR`, `HTTP_TIMEOUT_MS` | the values for tests from the [README](../README.md#18-set-up) | The same values as for the services |
| `HTTP_URL` | `http://localhost:8080` | mtls: the address without TLS |
| `TEMPO_URL`, `PROMETHEUS_URL` | `http://localhost:3200`, `http://localhost:9090` | slo |
| `RTO_MINUTES` | `30` | resilience |
| `PROJECTOR_STOP_CMD`, `PROJECTOR_START_CMD` | not set | projections |
| `RECONCILER_KILL_CMD` | not set | reconciliation: kills the worker during 50,000 lines |
| `LEDGER_URL`, `CERT_DIR` | not set | mtls: address of the ledger, and a folder with certificates, see below |
| `INTRUDER_CMD` | not set | mtls: starts a pod that opens a connection to the ledger. It must *fail* |
| `DB_CREDENTIALS_REVOKE_CMD` | not set | mtls: takes away all users that Vault has made for the ledger |
| `CERT_ROTATE_CMD` | not set | mtls: makes new certificates for `api` and `ledger` |
| `DB_DUMP_CMD`, `LEDGER_DUMP_CMD` | not set | encryption: print all data of one database |
| `KEY_ROTATE_CMD`, `REWRAP_CMD` | not set | encryption: a new version of the key, and your job that encrypts old data again |
| `VAULT_STOP_CMD`, `VAULT_START_CMD` | not set | encryption: the second one must wait until Vault is unsealed |
| `FAULT_ON_CMD`, `FAULT_OFF_CMD` | not set | slo: cut the connection between `api` and `ledger`, and repair it |
| `CANARY_GOOD_CMD`, `CANARY_BAD_CMD` | not set | resilience: start a release, and do not wait for its end |
| `LEDGER_KILL_CMD` | not set | resilience: kills all copies of the ledger |
| `RESTORE_CMD` | not set | resilience: **destroys the database of your test cluster**, and restores it to `RESTORE_TIME`, which the test sets |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

### Certificates for `mtls.test.ts`

`CERT_DIR` contains `ca.pem`, `api.pem`, `api-key.pem`, `projector.pem`, `projector-key.pem`, and a stranger from another CA. Take the first ones from the Secrets of cert-manager. Make the stranger yourself:

```bash
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 30 \
  -subj "/CN=api" -addext "subjectAltName=DNS:api" -keyout stranger-key.pem -out stranger.pem
kubectl --context kind-paywave -n paywave port-forward svc/ledger 9443:9443 &
export LEDGER_URL=https://localhost:9443 CERT_DIR=../paywave/certs
```

The certificate of the ledger must contain the name `ledger`. These files are keys. Put the folder into `.gitignore`.

### Commands that fit a Helm chart in the namespace `paywave`

```bash
K="kubectl --context kind-paywave -n paywave"
V="kubectl --context kind-paywave -n vault exec vault-0 -- vault"
export PROJECTOR_STOP_CMD="$K scale deploy/projector --replicas=0 && $K wait --for=delete pod -l app=projector --timeout=60s"
export PROJECTOR_START_CMD="$K scale deploy/projector --replicas=2 && $K rollout status deploy/projector --timeout=120s"
export RECONCILER_KILL_CMD="$K delete pod -l app=reconciler --force --grace-period=0"
export LEDGER_KILL_CMD="$K delete pod -l app=ledger --force --grace-period=0"
export INTRUDER_CMD="$K run intruder --rm -i --restart=Never --image=busybox:1.37 -- nc -z -w 5 ledger 9443"
export DB_CREDENTIALS_REVOKE_CMD="$V lease revoke -prefix database/creds/ledger"
export KEY_ROTATE_CMD="$V write -f transit/keys/paywave/rotate"
export REWRAP_CMD="bash ../paywave/tools/rewrap.sh"
export FAULT_ON_CMD="$K apply -f ../paywave/deploy/chaos/no-ledger.yaml"
export FAULT_OFF_CMD="$K delete -f ../paywave/deploy/chaos/no-ledger.yaml --ignore-not-found"
export CANARY_GOOD_CMD="bash ../paywave/tools/release.sh good"
export CANARY_BAD_CMD="bash ../paywave/tools/release.sh bad"
export RESTORE_CMD="bash ../paywave/tools/restore.sh"
```

The names are examples. The context is always in the command, so that you never destroy the wrong database. `INTRUDER_CMD` only opens a connection, and sends nothing. A complete request would fail without a certificate anyway, and would not show if your network policy works. Run it once *before* you create the policies: it must succeed then. Otherwise, its failure proves nothing.

Run the files with commands on their own:

```bash
npx tsx --test 16-capstone/13-paywave-nestjs/acceptance/resilience.test.ts
```

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| Your threat model | Read it to a friend |
| `UPDATE` on events is forbidden | One integration test with the user of the service |
| Two commits in the wrong order | Your own test with two open transactions, see [M4](../milestones.md#m4--the-blackboard) |
| Mutation score | `make mutation` |
| Memory of the reconciler | `kubectl top pod`, or the metric, during 500,000 lines |
| 300 payments per second, and the HPA | k6, with `kubectl get hpa -w` next to it |
| The slow alert, and `BooksDoNotAgree` with a wrong cent | `promtool test rules` |
| Old formats of events | A folder with one example of each version, read by your tests |
| Secrets in Git | gitleaks |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml), and the bank is in [bank.yaml](../bank.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own people and settlements, so you can run the suite again and again. It leaves data behind.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
