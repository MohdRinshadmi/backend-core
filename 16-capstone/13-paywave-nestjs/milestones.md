# PayWave — Build It Step by Step

> Ten milestones from a blank sheet of paper to a wallet that can prove every cent, and that you have broken and restored yourself. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--what-can-go-wrong) | What can go wrong? | ●●●○ | 5 days |
| [M2](#m2--something-that-you-have) | Something that you have | ●●●○ | 4 days |
| [M3](#m3--ink) | Ink | ●●●● | 6 days |
| [M4](#m4--the-blackboard) | The blackboard | ●●●● | 5 days |
| [M5](#m5--two-books) | Two books | ●●●○ | 4 days |
| [M6](#m6--passports) | Passports | ●●●● | 5 days |
| [M7](#m7--a-lost-disk) | A lost disk | ●●●○ | 3 days |
| [M8](#m8--a-promise-and-a-law) | A promise and a law | ●●○○ | 2–3 days |
| [M9](#m9--one-in-ten) | One in ten | ●●●○ | 3 days |
| [M10](#m10--the-worst-day) | The worst day | ●●●● | 4 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
NODE_EXTRA_CA_CERTS=../paywave/certs/ca.pem BASE_URL=https://localhost:8443 RECEIVER_HOST=host.docker.internal \
  npx tsx --test 16-capstone/13-paywave-nestjs/acceptance/<file>
```

### A folder layout that works

```text
paywave/
├── apps/
│   ├── api/               # accounts, second factor, transfers, reading
│   ├── ledger/            # commands, event store
│   ├── projector/         # events → tables
│   └── reconciler/        # payouts, settlements
├── libs/
│   ├── ledger-domain/     # pure: Money, Wallet, events, rules. No Nest, no database
│   ├── platform/          # config, logging, tracing, mTLS, Vault, problem details
│   └── contracts/         # types of events and commands
├── migrations/{api,ledger,reconciler}/
├── test/properties/       # fast-check
├── deploy/chart/  deploy/systems/  deploy/chaos/  deploy/rollouts/
├── infra/                 # Terraform: cluster, Vault policies
├── load/                  # k6
├── tools/fakebank/
├── docs/threat-model.md  docs/glossary.md  docs/adr/  docs/dr/  docs/perf/  docs/runbooks/  docs/incidents/
├── Dockerfile  Makefile  package.json  package-lock.json  openapi.yaml
```

**Rule of thumb:** `ledger-domain` imports nothing but itself. If you delete all other folders, its tests still run.

---

## M1 — What can go wrong?

**Objective:** a list of threats before the first line of code, and then accounts on a cluster with TLS.

**Topics:** [Threat modeling](../../08-security/01-threat-modeling/), [HTTPS](../../01-http-fundamentals/02-https/), [Kubernetes basics](../../11-devops/04-kubernetes-basics/)

### Steps

**With a pen**

1. **Draw the data flow:** people, services, databases, the bank, Vault, backups, logs. Draw a line wherever data goes from somebody whom you trust more to somebody whom you trust less.
2. **Go along each line with STRIDE:** pretending to be somebody, changing data, denying what one did, reading what is secret, making it stop, getting more rights.
3. **Write a table:** threat, how likely, how bad, what you do, and *which test proves it*. At least 15 lines. Some lines end with "we accept this, because …".
4. **Write a glossary:** what exactly is a transfer, an entry, a deposit, a payout, a settlement? Use these words in the code.

**With code**

5. **Start a NestJS monorepo** with `api` and `ledger`. The set-up of a NestJS service is in [HireHub, M1](../07-hirehub-nestjs/milestones.md).
6. **Set a global `ValidationPipe`** with `whitelist`, `forbidNonWhitelisted` and `transform`, and turn its errors into problem details with all fields. Write one pipe or decorator for money: whole cents, one currency, never a float, and `"100"` is not `100`.
7. **Build accounts and sessions.** Argon2id for passwords. The token is random, and only its hash is in the database. Unknown email and wrong password take the same time.
8. **Think about two different locks:** ten wrong passwords for one email stop new sign-ins for a while. They never end a session that exists. Why?
9. **Bring it into kind,** with `make up`. cert-manager creates your own CA and the certificate for `localhost`. Plain HTTP answers with `308`.
10. **Two keys for two doors:** one for operators, and one for the bank.

**Expected behaviour:** `curl --cacert certs/ca.pem https://localhost:8443/readyz` gives `200`. Without `--cacert`, it refuses.

**Done when**

- [ ] `docs/threat-model.md` has the picture, the lines, 15 threats, and a test for each control
- [ ] A friend found a threat that you did not have
- [ ] `make down && make up` works twice in a row
- [ ] `foundation.test.ts` passes

---

## M2 — Something that you have

**Objective:** a stolen password opens the door, and nothing in the house can be moved.

**Topics:** [MFA and passkeys](../../02-authentication-authorization/08-mfa-and-passkeys/)

### Steps

1. **Add the authenticator app:** secret, QR code, first code, and only then it is active. Ten recovery codes, saved as hashes, shown once.
2. **Make every code work once.** Save the last time step that was used, in the same statement that checks it. Two requests with the same code at the same moment: one wins.
3. **Count wrong codes** so that twenty at once are not twenty attempts. Counting and checking must be one step.
4. **Add passkeys** with `@simplewebauthn/server`. Save the challenge on the server, let it live for 5 minutes, and delete it at the first use, also if the answer was wrong. Demand user verification.
5. **Protect the second factor with itself:** a new passkey needs a code, and so do a new bank account and removing the app.
6. **Write one function** `needsConfirmation(transfer, history)`. It gets the amount, the target, and what was sent without a confirmation in the last 24 hours. Pure, and easy to test.
7. **Build the confirmation.** The challenge for a passkey belongs to this payment. Where do you save what it belongs to? Prepare the two routes. Money comes in M3.
8. **Let payments end** that nobody has confirmed.

**Expected behaviour:** you can write down what somebody with only your password can do: look at the balance, and send up to €500 in 24 hours.

**Done when**

- [ ] The line "stolen password" in the threat model has links to tests
- [ ] ADR written: why the confirmation is for each payment, and not for 15 minutes
- [ ] The tests of `mfa.test.ts` without "M3" in their name pass

---

## M3 — Ink

**Objective:** a ledger in which nothing can be changed, and nobody can be below zero.

**Topics:** [Event sourcing](../../06-backend-architecture/11-event-sourcing/), [Domain-driven design](../../06-backend-architecture/02-domain-driven-design/), [Property-based testing](../../13-testing/09-property-based-testing/), [Mutation testing](../../13-testing/10-coverage-and-mutation-testing/)

### Steps

**The rules, without a database**

1. **Write `Money`:** whole cents and a currency. Adding, subtracting, comparing, and an error for different currencies.
2. **Write the events:** `WalletOpened`, `MoneyDeposited`, `MoneySent`, `MoneyReceived`, `PayoutStarted`, `PayoutReturned`, `WalletClosed`. In the past tense, because they have happened. No names, no notes, no phone numbers.
3. **Write two functions:** `apply(state, event) → state`, which never fails, and `decide(state, command) → events or a refusal`, which has all of the rules.
4. **Test with properties** (fast-check): any series of commands, and then: no balance below zero, the sum of all sides is zero, applying all events gives the same state as doing it step by step.
5. **Run Stryker** on this folder. A mutant that survives is a rule that nobody tests.

**The store**

6. **Create `events`** with a unique constraint on stream and version. The user of the service may `INSERT` and `SELECT`. Try an `UPDATE`, and enjoy the error.
7. **Append with an expected version.** If somebody was faster, read again and decide again. How often? What does the caller hear after the last attempt?
8. **A payment has two wallets.** Both streams must get their event, or none. In one database, one transaction is enough. But with two streams, two payments in opposite directions can wait for each other. How do you avoid it? Write an ADR about the other way: one stream for each *transfer*, and a saga.
9. **Do a command once.** Its ID is the ID of the transfer, or the reference of the bank. Save it in the same transaction.
10. **Take a snapshot** every `SNAPSHOT_EVERY` events, after the commit. A snapshot is a cache. If its format changes, throw all of them away.
11. **Build the trial balance and the check** for one wallet. Both must be calculated from the same position.
12. **Think about the popular shop:** 50 payments per second into one stream. Who fights with whom? Is there a rule for the receiver that needs the newest state at all?

**Expected behaviour:** 20 payments of 30 cents from a wallet with 100 cents: three work, and 10 cents are left. Every time.

**Done when**

- [ ] The mutation score of `ledger-domain` is at least 85%, and you can explain each survivor
- [ ] A failing example that fast-check has made small is now a normal test
- [ ] ADR written: why event sourcing here, and what it costs
- [ ] `ledger.test.ts` and all of `mfa.test.ts` pass. The tests read the balance, so begin with a simple projection in the same transaction

---

## M4 — The blackboard

**Objective:** reading is fast and separate, and somebody who has just paid always sees it.

**Topics:** [CQRS](../../06-backend-architecture/10-cqrs/)

### Steps

1. **Take the projection out** of the transaction of the ledger. The `projector` asks for events after its position, changes the tables, and saves the new position *in the same transaction*. Now every event counts exactly once.
2. **Find the missing event.** Two transactions get positions 101 and 102. 102 commits first. The projector reads 102, saves its position, and never sees 101. Build this case in a test *before* you solve it.
3. **Work with groups** of up to 500 events, and sleep only if there are none.
4. **Let two copies run,** one that works and one that waits.
5. **Give each write its position,** and let reading wait for it: `Min-Ledger-Position`. For at most 2 seconds. How do you wait without asking the database 100 times?
6. **Put the balance after each entry** into the statement. In which order do entries need to arrive for this?
7. **Build it again:** new tables next to the old ones, from position 0, until they have caught up. Then switch, in one transaction. Readers and pages with a cursor must not notice.
8. **Change a projection** for practice: add a column "sum of this month". You need no migration of data. You need a rebuild.
9. **Measure the lag** in seconds and in events.
10. **Answer questions about the past:** `GET /wallet?at=`. Which of your two sides can do this better?

**Expected behaviour:** you stop the projector. Payments work, balances are old and say so. You start it, and after some seconds everything is right, and nothing is counted twice.

**Done when**

- [ ] The test for the missing event exists, and you saw it fail
- [ ] A rebuild with 2,000,000 events runs in under 10 minutes, and `docs/perf/` says where the time goes
- [ ] ADR written: how somebody reads their own writes, with two alternatives
- [ ] `projections.test.ts` passes, once also with its commands

---

## M5 — Two books

**Objective:** money comes from the bank and goes back to it, and every night, both books are compared.

**Topics:** [Long jobs](../../09-background-processing/05-long-jobs/), [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/)

### Steps

1. **Write a small FakeBank** from [bank.yaml](bank.yaml), or take the one of the [tests](acceptance/helpers.ts) as an idea.
2. **Accept deposits.** The bank repeats them. The same reference with another amount is not a repetition, but an alarm.
3. **Send payouts:** first the event `PayoutStarted`, then the job, then the bank. The same key for every attempt. If the bank refuses, there is a new event that brings the money back. A timeout is not a refusal.
4. **Read the settlement file as a stream.** 50,000 lines are 2 MB today, and 500 MB in three years. Save it first, check its last line, and only then compare.
5. **Compare in groups** of 1,000 lines, and save after each group how far you are. A worker that dies continues there, and finds each difference once.
6. **Find all four kinds** of differences. For three of them, you look from the file to the ledger. For the fourth one, you must look the other way.
7. **Never repair by yourself.** Show the differences. Write a runbook: who decides, and how is a correction booked?
8. **Handle a file that is missing, cut off, or slow.**
9. **Run it every night** at a fixed time, once, although there are two copies.

**Expected behaviour:** you delete one line from a file with 50,000, and change one cent in another line. The job finds both in under a minute.

**Done when**

- [ ] You killed the worker three times during one file, and the result was the same
- [ ] Memory stays under 256 MB with 500,000 lines
- [ ] A runbook "the bank says something else"
- [ ] `reconciliation.test.ts` passes, once also with `RECONCILER_KILL_CMD`

---

## M6 — Passports

**Objective:** inside of the cluster, nobody is trusted because of where they are.

**Topics:** [Encryption and TLS](../../08-security/10-encryption-and-tls/), [Service authentication](../../02-authentication-authorization/10-service-authentication/), [Secrets](../../08-security/11-secrets/), [Kubernetes networking](../../11-devops/07-kubernetes-networking/)

### Steps

**Certificates**

1. **Give every service a certificate** from cert-manager, with its name in it, valid for 24 hours.
2. **Let the ledger demand one,** and let the callers check the one of the ledger. Both sides. Do it in your own code this time, and not with a service mesh. You will understand meshes better afterwards. ADR: what would a mesh do for you?
3. **Read the name** from the certificate, and decide: who may write, who may read all events, who may only ask for one balance?
4. **Change certificates while the service runs.** The files change on the disk. Who tells Node? And what do connections do that are open already?

**Passwords**

5. **Start Vault,** and let services sign in with their Kubernetes account. No token in a Secret.
6. **Let Vault make users for PostgreSQL** that live for one hour. The service asks for a new one before the old one ends, and exchanges its pool without losing a request.
7. **Take one away** while people pay. What does a request do that is in the middle of a transaction?
8. **Look for old secrets** with gitleaks, in the whole history of Git.

**Walls**

9. **Close everything** with network policies, and allow only the arrows of the [picture](README.md#10-architecture). Start a pod that is not on the list, and try.
10. **Check TLS from outside:** version, redirect, HSTS.

**Expected behaviour:** you are inside of the pod `reconciler`, and can neither read a phone number nor change an event.

**Done when**

- [ ] The threat "a pod is taken over" has a list for each pod: what can somebody do from here?
- [ ] No password for a database is in any file, Secret or environment variable
- [ ] ADR written: mTLS in the code, or a mesh
- [ ] `mtls.test.ts` passes with all of its commands

---

## M7 — A lost disk

**Objective:** somebody finds your backup, and learns nothing about anybody.

**Topics:** [Encryption and TLS](../../08-security/10-encryption-and-tls/), [Secrets](../../08-security/11-secrets/)

### Steps

1. **Make a list of all personal data,** with a column "why do we have it?". Delete what has no reason.
2. **Encrypt IBAN and phone number** with Transit of Vault. The key never leaves Vault. Bind each value to its row, so that nobody can copy Ann's IBAN into Eve's row.
3. **Search for a phone number** without decrypting everything: an index with an HMAC. A plain hash is not enough. Why? There are only some billion phone numbers.
4. **Change the key.** New data uses the new version, and old data can still be read. What happens to your index?
5. **Encrypt old data again** in small groups, while people work. When nothing uses the old version any more, forbid it.
6. **Live without Vault for a while.** Which routes need it, and which ones do not? What do you keep in memory, and for how long?
7. **Let people leave.** Delete the personal data, close the wallet, and leave the events. Now check: does any event, log line, trace or backup still say who it was? For backups, write down how long they live.
8. **Read a dump** of your own database, like a thief.

**Expected behaviour:** `pg_dump | grep` finds no phone number, no IBAN, and no secret of an app.

**Done when**

- [ ] The key was changed twice under load, without an error
- [ ] The table of personal data is in `docs/`, with the time after which each one is deleted
- [ ] ADR written: encryption of fields, of the disk, or both, and against whom each one helps
- [ ] `encryption.test.ts` passes with all of its commands

---

## M8 — A promise and a law

**Objective:** an alarm if people cannot pay, and another one if one cent is missing.

**Topics:** [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/), [Distributed tracing](../../12-monitoring/07-distributed-tracing/)

### Steps

1. **Trace a payment** from the door to the projection: `paywave-api`, `paywave-ledger`, `paywave-projector`. The event carries the `traceparent`. It is not personal data.
2. **Clean the traces:** no names, notes, phone numbers and tokens. The statement of a query can contain one.
3. **Write the SLI** from the [promise](README.md#the-promise), recording rules `slo:transfers_bad:ratio_rate5m`, `…30m`, `…1h`, `…6h`, and the alerts `TransferBudgetFastBurn` and `TransferBudgetSlowBurn`, with severity and `runbook_url`. If this is new for you, [AskDocs, M8](../11-askdocs-fastapi/milestones.md#m8--a-promise-and-an-alarm) goes through it in small steps.
4. **Write `BooksDoNotAgree`.** The trial balance runs every minute, and its difference is a metric. What if this job itself is dead?
5. **Write a log for the auditor:** who has changed a second factor, a bank account, a key? Which operator has looked at which wallet? It is a table that can only grow, and not a log file.
6. **Test the rules** with `promtool`, also for a night with five payments.
7. **Build a dashboard** with three questions: can people pay? Do the books agree? How old is the blackboard?

**Expected behaviour:** you cut the connection between `api` and `ledger`. Balances can still be read. The alarm comes within three minutes.

**Done when**

- [ ] You put one wrong cent into a test database, and the right alarm came
- [ ] Three runbooks: payments fail, books do not agree, projections are late
- [ ] `slo.test.ts` passes, once also with the fault commands

---

## M9 — One in ten

**Objective:** a new version meets a tenth of the people first. If it is bad, it goes away while you sleep.

**Topics:** [Continuous delivery](../../11-devops/09-continuous-delivery/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/)

### Steps

1. **Give every container requests and limits** from measured numbers, and three probes with a reason for each time. Run the k6 load from the [targets](README.md#9-performance-targets), and write the results into `docs/perf/`.
2. **Let `api` grow** from 2 to 6 copies with an HPA under this load, and shrink again. The ledger does not need one. Why would more copies not help it?
3. **Make a normal rollout right:** 100 requests per second, no failed one. Stop in the right order: not ready, wait, finish, close.
4. **Exchange the Deployment** of `api` for a Rollout of Argo: 10%, 50%, 100%, with a pause after each step. The plugin for the Gateway API sets the weights in your `HTTPRoute`. The HPA must point to the Rollout now.
5. **Write the analysis:** a query to Prometheus that looks only at the *new* version. More than 1% errors, and it is over. How many requests do you need before 1% means something?
6. **Build a bad version** on purpose. It answers one of the payments with `500`. Let it loose, and take your hands off the keyboard.
7. **Think about what a canary cannot see:** a payment that gives `201` and books the wrong amount. Which of your checks sees it?
8. **Order your migrations:** both versions run at the same time, for 20 minutes. Expand, switch, contract.
9. **Do the same for events.** The new version writes `MoneySent` with a new field. Then it is rolled back. Can the old version read this event? Events live for ever, so every version must read every format there ever was.
10. **Sign your images,** and deploy by digest.

**Expected behaviour:** you start the bad version, and get a coffee. When you are back, the old one is alone, and there is a report.

**Done when**

- [ ] `docs/perf/` has the results of k6, and the output of `kubectl get hpa -w` in both directions
- [ ] A video or a log of a canary that went back without a hand
- [ ] ADR written: how events change, with an example of an upcaster
- [ ] The two canary tests in `resilience.test.ts` pass

---

## M10 — The worst day

**Objective:** somebody has destroyed the database at 15:04. At 15:34, PayWave works again, as it was at 15:03:59.

**Topics:** [Disaster recovery](../../14-production-engineering/06-disaster-recovery/), [Backups and operations](../../04-databases/11-backups-and-operations/), [Incident response](../../14-production-engineering/08-incident-response/)

### Steps

**Before**

1. **Archive the log** of PostgreSQL all the time into SeaweedFS, and take a base backup every night. A quiet database writes little. How old can the newest piece in the archive be? This is your RPO.
2. **Check the archive every day,** with an alert. A backup that failed three weeks ago is worse than none, because you believe in it.
3. **Write the runbook** for a restore, with exact commands. Then give it to a friend.

**The drill**

4. **Write a script** `restore` that takes a time, builds a *new* cluster next to the old one, and lets the services change over. Never write over the old one. You need it to find out what happened.
5. **Destroy the database,** and start the clock.
6. **Look at everything that is newer than the ledger now:** projections, snapshots, positions in the projector, payouts that the bank has made already. For each of them: what do you do?
7. **Compare with the bank.** Payments after 15:04 are lost for you, but not for the bank. The settlement file finds them.
8. **Write the report** in `docs/dr/`: RPO and RTO as measured numbers, a timeline, and what you change.

**Chaos and an incident**

9. **Three experiments** with Chaos Mesh, each with hypothesis, steady state, limits and a stop condition: the ledger dies under load, Vault is away for ten minutes, the network between `api` and `ledger` loses 5% of its packets.
10. **Have a game day.** One person breaks something. One leads, one repairs, one writes and talks to the "customers". Then a postmortem without blame, with actions that have a name and a date.

**Expected behaviour:** the first restore takes two hours, and the third one twenty minutes. This is why you practise.

**Done when**

- [ ] `docs/dr/` has two drills, and the second one is faster
- [ ] A friend did the restore with your runbook, and you were silent
- [ ] `docs/incidents/` has a timeline with minutes, and a postmortem
- [ ] `terraform plan` shows no changes
- [ ] `resilience.test.ts` passes with all of its commands, and then all files on a fresh cluster

---

← [Project brief](README.md) · [Hints](hints.md) →
