# SplitEasy — Build It Step by Step

> Nine milestones from an empty folder to a service you would trust with your own money. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--foundation-groups-and-access) | Foundation, groups and access | ●●○○ | 2 days |
| [M2](#m2--money-and-the-ledger) | Money and the ledger | ●●●○ | 2–3 days |
| [M3](#m3--property-based-tests) | Property-based tests | ●●○○ | 1 day |
| [M4](#m4--settlements-and-the-payment-provider) | Settlements and the payment provider | ●●●● | 2–3 days |
| [M5](#m5--signed-webhooks) | Signed webhooks | ●●●○ | 2 days |
| [M6](#m6--a-tamper-evident-audit-log) | A tamper-evident audit log | ●●●○ | 1 day |
| [M7](#m7--exports-that-survive-a-crash) | Exports that survive a crash | ●●●● | 2 days |
| [M8](#m8--testing-the-tests) | Testing the tests | ●●○○ | 1 day |
| [M9](#m9--operations-and-backups) | Operations and backups | ●●●○ | 2 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, use Conventional Commits, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8000 npx tsx --test 16-capstone/03-spliteasy-fastapi/acceptance/<file>
```

### A folder layout that works

```text
spliteasy/
├── src/spliteasy/
│   ├── domain/            # money.py, split.py, ledger.py, settlement.py: no imports from outside
│   ├── app/               # services: permissions, transactions, order of steps
│   ├── ports.py           # protocols, for example PaymentProvider
│   ├── adapters/          # database, fakepay.py, storage.py
│   ├── http/              # routers, schemas, errors, webhooks
│   ├── main.py  worker.py  config.py
├── fakepay/               # your small provider for development
├── migrations/
├── tests/unit/  tests/integration/  tests/api/
├── docs/adr/  docs/explain/  docs/perf/  docs/runbooks/  docs/testing.md
├── compose.yaml  Dockerfile  pyproject.toml  uv.lock  openapi.yaml
```

**Rule of thumb:** if a rule is about money, it lives in `domain/`, and you can test it without starting anything.

---

## M1 — Foundation, groups and access

**Objective:** closed groups, and a plan for testing.

**Topics:** [REST](../../03-api-development/01-rest/), [Broken access control](../../08-security/08-broken-access-control/), [Continuous integration](../../11-devops/08-continuous-integration/), [Testing strategy](../../13-testing/01-testing-strategy/)

### Steps

1. **Build the skeleton:** project, checks, settings, Compose, database, migrations, middleware, problem details, health endpoints. The steps are in [ClinicBook M1](../01-clinicbook-fastapi/milestones.md#m1--foundation-and-contracts). If you have built it, copy yours. Remove Redis and Mailpit, and add SeaweedFS.
2. **Add accounts:** register, login, `/me`. Argon2id, a JWT that lives one hour.
3. **Write `docs/testing.md`** before you have many tests. One table: which risk is covered by which kind of test, and how long each kind may take. Unit tests under 30 s, integration tests under 3 min.
4. **Set up CI:** lint, types, unit tests, integration tests with PostgreSQL, image build, then the acceptance tests against Compose. Under 10 minutes. Write the times into the README.
5. **Create groups and memberships.** The owner is a member with a role.
6. **Write one dependency** that loads the group *for this user* in one query, or answers `404`. Every route below `/groups/{group_id}` uses it. Nobody loads a group in another way.
7. **Add invitations.** 32 random bytes, stored as a hash, valid for 7 days. Accepting uses the token and creates the membership in one transaction, so of eight people with the same token only one gets in.
8. **Add leaving and removing.** Keep the row and set `left_at`, because the history needs the name.

**Expected behaviour:** a stranger gets the same `404` for your group as for a group that never existed, also when the body of the request is wrong.

**Done when**

- [ ] Tests override the dependency for the current user, and patch no modules
- [ ] A new route without the group dependency breaks a test of yours
- [ ] `foundation.test.ts` and `groups-access.test.ts` pass with `--test-name-pattern "M1"`

---

## M2 — Money and the ledger

**Objective:** not one cent appears or disappears.

**Topics:** [Domain-driven design](../../06-backend-architecture/02-domain-driven-design/), [Relational modeling](../../04-databases/01-relational-modeling/), [Transactions](../../04-databases/05-transactions-and-acid/), [Unit tests](../../13-testing/02-unit-tests/)

### Steps

1. **Write a glossary** in `docs/`: expense, share, entry, posting, balance, settlement. Use exactly these words in code, tables and API.
2. **Write the value object `Money`:** an integer in the smallest unit, and a currency. It cannot be changed. Adding two currencies is an error. There is no way to create it from a float.
3. **Write the four splits as pure functions,** with the rounding rule of the contract: round down, then give the rest to the largest cut-off fractions. Calculate only with integers. Test with a table: 1 cent, 2 cents for three people, 33.33%.
4. **Write the ledger rule:** an entry has at least two postings that add up to zero, all in one currency. Building a wrong entry must be impossible. If somebody pays only for themselves, there is nothing to post, so this expense gets no entry, and neither does its void.
5. **Create the tables,** with amounts as `bigint`. Let the database check the sum of the postings at commit.
6. **Add an expense** in one transaction: lock the group, check the members, save the expense, the shares, the entry and the postings, and update the balance of each account.
7. **Decide why the group is locked.** What could go wrong if somebody leaves at the same moment? Write an ADR: lock per group, against no lock with atomic updates.
8. **Add balances and the ledger endpoint.** Read the stored balance. Adding up 100,000 entries on each request is too slow.
9. **Suggest transfers:** let the person who owes most pay the person who is owed most, and repeat. This needs fewer payments than there are people.
10. **Add voiding,** with an opposite entry. It works once, also for ten parallel requests.

**Expected behaviour:** try to insert an unbalanced entry with `psql`. The database refuses at `COMMIT`.

**Done when**

- [ ] `grep -rn "float" src/spliteasy/domain` finds nothing
- [ ] The unit tests of the domain take less than 5 s and need no Docker
- [ ] `groups-access.test.ts` passes with `--test-name-pattern "M2"`
- [ ] `ledger.test.ts` passes with `--test-skip-pattern "M4"`. The skipped test needs cash settlements

---

## M3 — Property-based tests

**Objective:** let the computer look for the example that you did not think of.

**Topics:** [Property-based testing](../../13-testing/09-property-based-testing/)

### Steps

1. **Add Hypothesis** and write a strategy that creates valid splits: 1 to 100 people, any amount up to the limit, all four kinds.
2. **Test properties of a split:** the shares add up to the amount, no share is negative, nobody is more than one unit away from their exact share, and the same input gives the same result.
3. **Test properties of a group:** after any list of expenses, voids and settlements, the balances add up to zero. After all suggested transfers, every balance is zero, and there were fewer transfers than people.
4. **Compare with a second calculation.** Write the split again in the simplest way, with `Fraction`, and let both run against each other.
5. **Write a state machine test** with `RuleBasedStateMachine`: random steps against your domain and against a simple model, a plain dictionary of balances.
6. **Break the code on purpose,** for example with `round()` instead of the rule. Look at the example that Hypothesis finds, and how small it is.
7. **Keep every found example** with `@example`, so that it is tested for ever.

**Expected behaviour:** the smallest failing example is something like "2 cents for 3 people", and not a list of 80 people.

**Done when**

- [ ] The properties run in CI with a limit on time
- [ ] You found at least one real mistake or a missing rule. If not, you tested too little
- [ ] `ledger.test.ts` still passes

---

## M4 — Settlements and the payment provider

**Objective:** one intention, at most one payment, whatever fails.

**Topics:** [Idempotency](../../01-http-fundamentals/16-idempotency/), [Layers and ports](../../06-backend-architecture/01-layers-and-ports/), [Test doubles](../../13-testing/03-test-doubles/), [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/)

### Steps

1. **Start with cash.** Lock the group, compare the amount with both balances, then write the settlement and the entry. Twenty parallel payments of the same debt give one success.
2. **Make the key required.** Without it the answer is `400`. For cash and for expenses, claim the key, do the work and store the answer in one transaction, as in [ClinicBook M6](../01-clinicbook-fastapi/milestones.md#m6--idempotent-booking).
3. **Define the port** `PaymentProvider` as a `Protocol`: create a payment, get a payment. Use words of your domain, not those of FakePay. Name the three results: accepted, refused, unknown.
4. **Write two adapters:** one over HTTP, and an in-memory fake for unit tests. Run the same tests against both, so that the fake cannot lie.
5. **Write a small FakePay** for development, from [payment-provider.yaml](payment-provider.yaml). Give it a page with the buttons "pay" and "refuse", and switches for "slow" and "broken".
6. **Draw the card payment on paper,** and mark every place where the process could die. For each place, write down what a second attempt finds.
7. **Split the work into three steps.** First commit the key and the pending settlement. Then call the provider, without an open transaction. Then commit the result. The settlement's ID is the idempotency key for the provider, so every attempt is the same payment.
8. **Continue instead of starting again.** If the client repeats the request after a `503`, find the pending settlement through its key, and go on from there.
9. **Limit the time:** 3 s per attempt, 3 attempts with backoff and jitter, 10 s in total. Repeat after timeouts, broken connections and `5xx`, never after `4xx`.
10. **Clean up:** a settlement that never got a payment ID becomes `failed` after an hour. Ask the provider first, if you can.

**Expected behaviour:** stop FakePay, pay, start FakePay, and send the same request again. There is one settlement and one payment.

**Done when**

- [ ] No unit test of the services needs a network
- [ ] You killed the API between step 1 and step 3 of the card payment, and the next attempt finished it
- [ ] ADR written: what the key guarantees, and what it does not
- [ ] `settlements.test.ts` passes, `groups-access.test.ts` with `--test-name-pattern "M4"`, and `ledger.test.ts` without skipping anything

---

## M5 — Signed webhooks

**Objective:** believe a message from the internet only when you can prove it.

**Topics:** [Webhooks](../../03-api-development/10-webhooks/), [Secrets](../../08-security/11-secrets/)

### Steps

1. **Read the raw bytes** of the body. Check the signature before you parse anything.
2. **Write the check yourself once,** from the [specification](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md): three headers, HMAC-SHA256, constant-time comparison, 5 min in both directions. Then compare your function with the package `standardwebhooks` in a test.
3. **Accept several signatures and several secrets.** Write down how to replace a secret without losing an event: add the new one, change it at the provider, remove the old one.
4. **Store the event first,** with a unique `webhook-id`. If it exists already, answer `200` and stop.
5. **Write the state machine** from the [README](README.md#states-of-a-settlement) as a pure function: state and event go in, new state and entry come out. Everything that is not listed changes nothing.
6. **Apply it in one transaction:** lock the settlement, change the state, write the entry. A second event with another ID finds the new state and does nothing.
7. **Compare amount and currency** with your settlement. If they differ, change nothing, count it in a metric, and look at it. Answer `200`, because sending it again would not help.
8. **Test the early event.** The provider may send `payment.succeeded` before it answers your own request. Step 3 of the card payment must not turn `succeeded` back into `pending`.
9. **Find lost events.** The worker asks the provider about every payment that has been pending for more than 15 min, and uses the same state machine.

**Expected behaviour:** ten copies of the same event give ten times `200` and one entry.

**Done when**

- [ ] Changing one space in the body makes the signature invalid
- [ ] You replaced a secret in the running system without a lost event
- [ ] A metric shows received, repeated, refused and mismatching events
- [ ] `webhooks.test.ts` passes with `RECONCILE_AFTER_SECONDS=5`

---

## M6 — A tamper-evident audit log

**Objective:** if somebody changes history, everybody can see it.

**Topics:** [Git internals](../../15-development-workflow/01-git-internals/), [Threat modeling](../../08-security/01-threat-modeling/)

### Steps

1. **Look at how Git does it.** `git cat-file -p HEAD` shows the parent's hash inside the commit. Your log uses the same idea.
2. **Write one function** `record(action, actor, subject, details)`. Call it inside the transaction of the change, so that neither exists without the other.
3. **Store the exact text** that you hashed, in a `text` column. If the database may format your JSON again, the hash no longer fits.
4. **Keep the chain straight.** Two transactions must not follow the same entry. You already lock the group. Check that every change really does, also webhooks and exports.
5. **Take away the rights.** The application connects with a role that may only `INSERT` and `SELECT` on this table. Another role runs the migrations.
6. **Write a check** as a command: it reads each chain and names the first wrong entry.
7. **Think like the attacker.** Somebody with full access can calculate all hashes again, or cut off the end. So store the latest hash of every group outside the database each day, for example in the object storage under a key that the application cannot overwrite.

**Expected behaviour:** change one letter with `psql` as administrator, and your command names the entry.

**Done when**

- [ ] `UPDATE audit_entries …` fails with the application's role
- [ ] Your check finds a changed, a removed and a cut-off entry
- [ ] You can say in one sentence what a hash chain does *not* protect against
- [ ] `audit-log.test.ts` passes. It contains an export, so build a first simple version of `POST exports`, or come back to this test after M7

---

## M7 — Exports that survive a crash

**Objective:** a large file, small memory, and no starting from the beginning.

**Topics:** [Long jobs](../../09-background-processing/05-long-jobs/), [Memory and streams](../../07-performance-scalability/04-memory-and-streams/), [Downloads](../../10-search-file-handling/04-downloads/)

### Steps

1. **Write the CSV line as a pure function.** Test it with quotes, commas, line breaks, formulas, and currencies with 0, 2 and 3 decimal places. Add a property: reading the line back gives the original values.
2. **Create the job** in PostgreSQL and answer `202`. Store the number of the last entry *now*, so that the content does not change while the job runs.
3. **Claim it in the worker** with `FOR UPDATE SKIP LOCKED` and a lease of 30 s, which each batch extends.
4. **Work in batches of 10,000 entries.** Read them with a keyset query, write one object `exports/{id}/00001.csv`, then save cursor and progress. In this order: if the worker dies in between, the batch is written again under the same name.
5. **Save the progress only if the lease is still yours.** Otherwise a worker that was only slow would continue next to its successor.
6. **Finish:** set `ready`. The parts together are the file.
7. **Sign the link:** HMAC over export ID and expiry. Compare in constant time, and give the same answer for "changed" and "expired".
8. **Stream the download:** one part after the other, never the whole file. Send `Content-Length`, because you know the sizes.
9. **Delete exports** after 7 days, in the storage and in the table.

**Expected behaviour:** kill the worker with `docker kill` in the middle. `rows_done` never gets smaller, and no line is missing or doubled.

**Done when**

- [ ] The worker stays under 256 MB with 100,000 entries
- [ ] A spreadsheet opens the file, and a description `=1+1` is shown as text
- [ ] `exports.test.ts` passes with `SEEDED=true` and `WORKER_KILL_CMD`

---

## M8 — Testing the tests

**Objective:** find out whether your tests would notice a mistake.

**Topics:** [Coverage and mutation testing](../../13-testing/10-coverage-and-mutation-testing/), [Merge, rebase and bisect](../../15-development-workflow/03-merge-rebase-and-bisect/)

### Steps

1. **Measure branch coverage** of `domain/`. The target is 90%. Look at the lines that are missing, and not at the number.
2. **Run `mutmut` on `domain/`** with only the unit tests. It changes your code in small ways and checks whether a test fails.
3. **Go through the survivors.** Each one is a missing test, unnecessary code, or a change without effect. Write the reason for each one that you leave.
4. **Reach a score of 80%.** Then run it once a week in CI and not on every commit.
5. **Prepare a bisect exercise.** On a practice branch, make 16 small commits. Hide a rounding mistake in one of them, or ask somebody else to do it. Every commit must build.
6. **Write a script** that starts the service, runs one acceptance test, and stops the service. The exit code is the answer:

   ```bash
   npx tsx --test --test-name-pattern "follows the rounding rule" 16-capstone/03-spliteasy-fastapi/acceptance/ledger.test.ts
   ```

7. **Let Git search:** `git bisect start`, name a bad and a good commit, then `git bisect run ./bisect.sh`. Write down the command, the number of steps and the commit it found.

**Expected behaviour:** 16 commits need about 4 steps.

**Done when**

- [ ] Branch coverage of `domain/` is at least 90%, and the mutation score at least 80%
- [ ] Every survivor is killed or explained in `docs/testing.md`
- [ ] The notes about your bisect are in the repository

---

## M9 — Operations and backups

**Objective:** after the worst day, the numbers are still right.

**Topics:** [Backups](../../04-databases/11-backups-and-operations/), [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [Dashboards](../../12-monitoring/06-dashboards/)

### Steps

1. **Add metrics:** the usual ones for requests, `ledger_entries_total` by `type`, settlements by method and result, webhook events by result, the age of the oldest pending payment, and the duration of exports.
2. **Write a consistency check** as a command: every entry adds up to zero, every stored balance equals the sum of its postings, every audit chain is valid. Run it every night, and alert when it finds something.
3. **Make a backup every night** with `pg_dump` in the custom format, to a storage that the application cannot delete from. Encrypt it, and alert on the *age of the last good backup*.
4. **Try the restore in CI:** restore into an empty database, run the consistency check, and compare the number of entries. Measure the time.
5. **Write down RPO and RTO.** With a backup every night, up to 24 hours are lost. What does this mean for card payments that FakePay has already charged? Your job for lost webhooks can bring some of it back. Find out what it cannot.
6. **Measure the targets** with k6, and save the results in `docs/perf/`.
7. **Finish the usual things:** graceful shutdown, small non-root image, dashboard, threat model.
8. **Write the runbook:** "a balance is wrong", "payments stay pending", "the audit check fails", "restore from backup".

**Expected behaviour:** delete the database, and get it back with only your runbook.

**Done when**

- [ ] The restore runs in CI and fails if the data is wrong
- [ ] You changed a balance by hand, and the nightly check found it
- [ ] The whole acceptance suite passes, including `foundation.test.ts` with `--test-name-pattern "M9"`
- [ ] You have graded yourself with [rubric.md](rubric.md)

---

← [Project brief](README.md) · [Hints](hints.md) →
