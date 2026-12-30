# GymFlow — Build It Step by Step

> Nine milestones from an empty folder to a gym that runs by itself. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--foundation-and-sessions) | Foundation and sessions | ●●●○ | 4 days |
| [M2](#m2--a-second-factor) | A second factor | ●●●○ | 2 days |
| [M3](#m3--plans-and-subscriptions) | Plans and subscriptions | ●●●○ | 3 days |
| [M4](#m4--payment-events) | Payment events | ●●●○ | 2 days |
| [M5](#m5--billing-that-runs-by-itself) | Billing that runs by itself | ●●●● | 4 days |
| [M6](#m6--classes-and-the-waitlist) | Classes and the waitlist | ●●●● | 3 days |
| [M7](#m7--the-door) | The door | ●●●○ | 2 days |
| [M8](#m8--feature-flags) | Feature flags | ●●●○ | 2–3 days |
| [M9](#m9--operations) | Operations | ●●●○ | 2 days |

The times are a rough guide for evenings and weekends.

M6 and M7 work with passes and need no payments. If you would like a break from money after M4, do them before M5.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/06-gymflow-express/acceptance/<file>
```

### A folder layout that works

```text
gymflow/
├── src/
│   ├── app.ts             # builds the Express app
│   ├── server.ts          # starts and stops the API
│   ├── worker.ts          # starts and stops the worker
│   ├── config.ts          # the only place that reads process.env
│   ├── http/              # middleware, problem details, cursor, validation
│   ├── sessions/          # store, cookie, CSRF
│   ├── accounts/  mfa/  gyms/  classes/  door/  flags/     # each: routes, service, queries
│   ├── billing/
│   │   ├── calendar.ts    # pure: when is the next payment due?
│   │   ├── states.ts      # pure: what does an event change?
│   │   ├── provider.ts    # the only file that knows FakePay
│   │   └── …
│   └── lib/               # db, redis, logger, clock
├── tools/fake-pay.ts      # your own fake provider for development
├── migrations/
├── tests/unit/  tests/integration/  tests/api/
├── docs/adr/  docs/explain/  docs/perf/  docs/runbooks/  docs/threat-model.md
├── compose.yaml  nginx.conf  Dockerfile  package.json  package-lock.json  openapi.yaml
```

**Rule of thumb:** nothing in `billing/` calls `new Date()`. The time is a parameter.

---

## M1 — Foundation and sessions

**Objective:** people can sign in with a browser, and no other website can act for them.

**Topics:** [Cookies](../../01-http-fundamentals/10-cookies/), [Sessions](../../01-http-fundamentals/11-sessions/), [Password hashing](../../02-authentication-authorization/02-password-hashing/), [Sessions vs tokens](../../02-authentication-authorization/03-sessions-vs-tokens/), [CSRF](../../08-security/06-csrf/), [CORS](../../08-security/05-cors/), [CSP](../../08-security/04-csp-and-security-headers/)

### Steps

1. **Build the skeleton.** The thirteen steps are in [ParcelTrack M1](../04-parceltrack-express/milestones.md#m1--foundation): project, checks, configuration, Compose, middleware, error handler, health, logs, CI. If you have built ParcelTrack or DocDrop, copy yours. Here `/readyz` also checks Redis, because nobody can sign in without it.
2. **Add gyms and accounts:** `POST /gyms` creates a gym and its first staff account in one transaction. `POST /gyms/{gym_id}/members` creates a member. Argon2id for passwords, with the parameters in an ADR. If you raise them later, renew the hash at the next login. Accept only time zones that your time library can calculate with.
3. **Decide: `express-session` or your own?** Write an ADR. Your own store is about 100 lines, and you learn what the library hides. The steps below work for both.
4. **Write the session store:** a random ID with 32 bytes for the cookie, and in Redis a small object with the user, the MFA state, the CSRF token, and the time of the login. As the key in Redis, use the SHA-256 of the ID.
5. **Add both time limits.** Redis ends quiet sessions, if you renew the time to live with each request. The absolute limit is a comparison with the time of the login.
6. **Set the cookie** with the prefix `__Host-` and all attributes from [openapi.yaml](openapi.yaml). Look at it in the developer tools of your browser, on `localhost` without HTTPS.
7. **Add `GET /auth/session`.** It starts an anonymous session if there is none. It is the only route that does this, or every robot would fill your Redis.
8. **Add login, logout, "sign out everywhere" and changing the password.** Every change of rights creates a new session and deletes the old one. For "everywhere" you need a way from the user to all of their sessions.
9. **Add the CSRF check** as one middleware for all requests that are not `GET`, `HEAD` or `OPTIONS` *and* have a session cookie: token from the header against token from the session, in constant time, and `Origin` against your list. The login needs it too.
10. **Put the middleware in this order,** and write down why: request ID, log, security headers, CORS, body size, session, CSRF, role, body, route. The webhook and the doors get their own path without session and CSRF.
11. **Set up CORS** for the exact origins in `CORS_ORIGINS`, with credentials.
12. **Write the login page:** one HTML answer, one small script with a nonce. Then try to put `<script>alert(1)</script>` into the page without the nonce, and look into the console.
13. **Attack yourself.** Write an HTML file with a hidden form that sends itself to `/auth/logout-all`. Serve it from another host name, for example `127.0.0.1` against `localhost`. Turn off your protections one at a time, and see which one stops it.
14. **Write the ADR** about sessions against tokens: what does "sign out" mean for each, and what does each request cost?

**Expected behaviour:** you copy the cookie into another browser and are signed in there. After "sign out", it is worthless in both.

**Done when**

- [ ] No route calls the CSRF check itself. A new `POST` route is protected without a thought
- [ ] The session ID is in no log and in no error message
- [ ] The attack page is in your repository, with a sentence for each protection
- [ ] `foundation.test.ts` and `sessions-csrf.test.ts` pass with `--test-name-pattern "M1"`

---

## M2 — A second factor

**Objective:** a stolen password alone opens nothing that belongs to other people.

**Topics:** [MFA and passkeys](../../02-authentication-authorization/08-mfa-and-passkeys/), [Encryption](../../08-security/10-encryption-and-tls/), [Broken access control](../../08-security/08-broken-access-control/)

### Steps

1. **Read [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238),** which has only a few pages. A code is an HMAC of the number of 30-second steps since 1970. Use a library for it, and check it with the test vectors in Appendix B.
2. **Add enrolling:** create a secret with 20 bytes, encrypt it with `MFA_ENCRYPTION_KEY`, and store it as "not confirmed". Return it once.
3. **Confirm it** with a first code. Only now does the second factor count, because somebody who scanned the QR code wrongly would be locked out for ever.
4. **Create ten recovery codes,** show them once, and store hashes.
5. **Give the session a new ID** when the state becomes `done`. More rights, new ID.
6. **Block everything else.** One middleware refuses staff sessions without `done` outside `/auth`. It must be the default, and not something that each route asks for.
7. **Accept each step once.** Store the number of the last step that was used, and accept only larger ones. Do it in the same `UPDATE` that checks it, because two requests can bring the same code.
8. **Count wrong codes for the account,** not for the session. Otherwise an attacker just signs in again. After five, answer `429` until the pause is over, even if the code is right.
9. **Make counting safe:** 20 guesses at the same moment must not all be checked. Lock the row first, then compare.
10. **Log the events** that a security team would ask for: enrolled, wrong code, locked, recovery code used. Without the codes.
11. **Add the role check** and the routes for `/members` and `/passes`. Every query contains the gym of the session.
12. **Try it with a real app** on your phone. Show the `otpauth_uri` as a QR code in your terminal.

**Expected behaviour:** you enter a code, sign out, sign in again within 30 seconds, and the same code is refused.

**Done when**

- [ ] The secret is not readable in a dump of the database
- [ ] ADR written: TOTP against passkeys, and what happens when somebody loses the phone and the recovery codes
- [ ] `mfa.test.ts` passes, and `foundation.test.ts` with `--test-name-pattern "M2"`

---

## M3 — Plans and subscriptions

**Objective:** the right dates, for ever, and one payment for one decision.

**Topics:** [Scheduling and cron](../../09-background-processing/06-scheduling-and-cron/), [Idempotency](../../01-http-fundamentals/16-idempotency/), [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/), [Test doubles](../../13-testing/03-test-doubles/)

### Steps

1. **Write `calendar.ts` first,** as a pure function: anchor date, number of the period and time zone in, an instant out. Add the months to the *anchor*, and never to the last date.
2. **Test it with a table:** 31 January in a leap year and in a normal year, both nights when the clocks change, a gym east and one west of you, and Kathmandu, whose offset has 45 minutes.
3. **Add the plans** and `GET /plans/{plan_id}/billing-dates`. It shows members what they will pay when, and it makes your calendar visible for tests.
4. **Create the tables** `subscriptions`, `invoices` and `payment_attempts` with the unique indexes from the [README](README.md#11-data-model). Try to break each rule in `psql` by hand.
5. **Write your own fake provider** in `tools/fake-pay.ts` after the contract in [payment-provider.yaml](payment-provider.yaml). It needs a switch for "no answer", "refused" and "slow".
6. **Write `provider.ts`:** one function that charges, with `PAYMENT_TIMEOUT_MS`. It returns one of three results: *accepted*, *refused*, *unknown*. A timeout, a broken connection and a `5xx` are *unknown*.
7. **Buy in three steps:**
   1. One transaction: create the subscription (`pending`), its first invoice (`open`) and an attempt. Commit.
   2. Call the provider. The ID of the attempt is the `Idempotency-Key` *and* the `reference`.
   3. Another short transaction: store what the provider said.
8. **Never hold a transaction or a lock during step 2.** Think about who else needs this row meanwhile.
9. **Let the database refuse a second subscription,** and turn its error into `409 already_subscribed`.
10. **Add `Idempotency-Key`** for the route. A repeated request gets the stored answer, a different body with the same key gets `422`.
11. **Handle the refusal:** the first invoice is `uncollectible`, the subscription is `cancelled`, and the member can try again at once.
12. **Add `GET /me/membership`** as one function that answers "may enter?" and "may book?". The door and the classes will use the same one.

**Expected behaviour:** you press "Buy" ten times quickly. You get one subscription and one payment.

**Done when**

- [ ] The tests of the calendar need no database and take milliseconds
- [ ] You killed the process between steps 1 and 3, and you know what the database looks like then
- [ ] `subscriptions.test.ts` passes with `--test-name-pattern "M3"`

---

## M4 — Payment events

**Objective:** believe the provider, but only the provider, and each message once.

**Topics:** [Webhooks](../../03-api-development/10-webhooks/), [Secrets](../../08-security/11-secrets/)

### Steps

1. **Keep the raw bytes** for this one route. `express.json()` must not touch it. If you have built SplitEasy or ParcelTrack, you know [Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md) already.
2. **Check in this order:** headers, time (5 min in both directions), signature with every secret, and only then the JSON.
3. **Store the event** with its unique `webhook-id`, and apply it in the same transaction. A repeated ID gives `200` and nothing else.
4. **Write `states.ts`** as a pure function: state of the attempt, invoice and subscription and the event go in, the new state comes out. Take the rules from the table in [openapi.yaml](openapi.yaml). Everything that is not listed changes nothing.
5. **Find the attempt by its `reference`,** which you know before the provider answers. Then compare payment ID, amount and currency. If something differs, change nothing, count it in a metric, and answer `200`.
6. **Lock in one order:** subscription, invoice, attempt. Use it here, in M5, and when somebody cancels.
7. **Test the early event.** The provider can report `succeeded` before it has answered your request. Step 3 of buying must not turn this back into `pending`.
8. **Ask about undecided payments.** A job looks for attempts without a decision that are older than `RECONCILE_AFTER_SECONDS`. If you know the payment ID, read the payment. If not, send the *same* request with the *same* key again. Both go through `states.ts`.
9. **Do not wait 15 minutes for a broken connection.** Repeat an *unknown* attempt after a few seconds, with growing pauses. The key makes it harmless.
10. **Add cancelling and resuming.** An active subscription ends with its paid period.

**Expected behaviour:** you unplug the provider in the middle of a purchase and plug it in again. The subscription becomes active, with one payment.

**Done when**

- [ ] The same function handles webhooks and answers to your own questions
- [ ] You replaced a webhook secret in the running system without losing an event
- [ ] `payment-webhooks.test.ts` passes, and `subscriptions.test.ts` with `--test-name-pattern "M4"`

---

## M5 — Billing that runs by itself

**Objective:** every period is charged once, no matter how many workers run and how long they slept.

**Topics:** [Scheduling and cron](../../09-background-processing/06-scheduling-and-cron/), [Database job queue](../../09-background-processing/02-database-job-queue/), [Retries](../../09-background-processing/04-retries-and-dead-letters/), [Isolation and locking](../../04-databases/06-isolation-and-locking/)

### Steps

1. **Do it wrong on purpose.** Start a `setInterval` in three workers that charges everybody who is due. Count the payments at your fake provider. Keep this test.
2. **Ask the database instead of a clock.** Every worker asks each `BILLING_TICK_SECONDS`: "Which subscriptions have a `current_period_end` in the past?" The question does not depend on *when* it is asked, so a missed tick does no harm.
3. **Take the rows with a lock** that others skip, some 100 at a time. In a short transaction for each subscription: create the invoice, move the period on, and create the attempt. Commit, and then call the provider.
4. **Trust the unique index, not the lock.** `(subscription_id, period_start)` is the promise. Remove the lock in a test, and check that nobody is charged twice.
5. **Decide what "catch up" means.** Here every missed period is charged, one after the other, because the gym was open. Write an ADR: for which jobs would you skip the missed runs?
6. **Do not create a new invoice** while one is `open`. Otherwise a member with an expired card collects debts for months.
7. **Add the attempts after a failure:** `past_due`, and `next_attempt_at` from `DUNNING_DELAYS_SECONDS`. After the last one, the invoice is `uncollectible` and the subscription is `cancelled`.
8. **Never start a new attempt while one is undecided.** If both succeed, the member pays twice. A partial unique index can promise this.
9. **Add changing the card.** If an invoice is open, charge the new card at once, unless a payment is still undecided.
10. **End what was cancelled:** a subscription with `cancel_at_period_end` gets no new invoice, and becomes `cancelled` at the end.
11. **Spread the load.** At 06:00, all members of a gym are due together. Limit how many payments one worker starts at the same time.
12. **Test with time as a parameter:** 14 months in one unit test, without sleeping.

**Expected behaviour:** you start three workers, stop all of them for three periods, and start them again. Every period has one invoice and one payment.

**Done when**

- [ ] The wrong version fails your test, and the right one passes it 50 times in a row
- [ ] Killing a worker with `SIGKILL` at any line leads to the same final state
- [ ] The plan of the query for due subscriptions is in `docs/explain/`, with 200,000 rows
- [ ] ADR written: polling the database, against BullMQ's scheduler, against Kubernetes CronJobs
- [ ] `billing-cron.test.ts` passes with `--test-name-pattern "M5"` and three workers

---

## M6 — Classes and the waitlist

**Objective:** a free place always goes to the person who has waited longest.

**Topics:** [Isolation and locking](../../04-databases/06-isolation-and-locking/), [Transactions](../../04-databases/05-transactions-and-acid/)

### Steps

1. **Add classes** for staff. Store the start in UTC, and show the local time too.
2. **Write one function, `fillPlaces(class)`.** It expects that the row of the class is locked. While there is a free place and somebody waits, it moves the first person up. Everything that can free a place calls it.
3. **Book under the same lock:** lock the class, check state and membership, then decide. `waitlisted` if the class is full *or* somebody is waiting.
4. **Check the membership at the start of the class.** A pass must still be valid then. A subscription counts if it renews, or if its paid period lasts long enough.
5. **Cancel under the same lock,** and call `fillPlaces` in the same transaction. If you did it a moment later in a job, a new request could take the place.
6. **Do not store positions.** Calculate them from the order. If you store them, every cancellation changes all rows behind it.
7. **Choose the order carefully:** a time stamp from the start of the transaction can be older than that of somebody who got the lock before. Give out a number under the lock.
8. **Let the index prevent double bookings** of one person, and turn its error into `409 already_booked`.
9. **Add changing the number of places** and cancelling the class.
10. **Connect it to M5:** when a membership ends, cancel its future bookings and fill the places. Think about the order of the locks, because now billing needs locks of classes.
11. **Race against yourself:** 24 people for 8 places, five cancellations at once, and a cancellation against a new booking, a hundred times.

**Expected behaviour:** in ten races between a cancellation and a new request, the waiting person wins ten times.

**Done when**

- [ ] No path frees a place without `fillPlaces`
- [ ] ADR written: locking the class, against `SERIALIZABLE` with repeats
- [ ] `waitlist.test.ts` passes, and `billing-cron.test.ts` with `--test-name-pattern "M6"` (needs M5)

---

## M7 — The door

**Objective:** one code, one person, one time, also when the network of the door is bad.

**Topics:** [Service authentication](../../02-authentication-authorization/10-service-authentication/), [Idempotency](../../01-http-fundamentals/16-idempotency/), [Encryption](../../08-security/10-encryption-and-tls/)

### Steps

1. **Add devices with keys,** `gfd_<public part>_<secret part>`, stored as SHA-256. It is the same construction as in [ParcelTrack M2](../04-parceltrack-express/milestones.md#m2--api-keys-and-scopes). A key belongs to one gym and can do one thing.
2. **Keep the callers apart.** A session cannot use a route for doors, and a door cannot use a route for people.
3. **Design the code:** version, member, gym, random ID, end time, and an HMAC-SHA256 over all of it. At most 200 characters. There is no need to store it when it is created.
4. **Check in this order:** signature, idempotency key, end time, gym, used before, membership, pause. Write down why an answer that is repeated comes before the end time.
5. **Let the database decide who was first:** `code_id` is unique in `check_ins`. Ten doors may ask at the same moment.
6. **Replay for the same device and the same `Idempotency-Key`.** The door did not hear your first answer, and the person is still outside. The same code with another key is a second person.
7. **Add the pause** `CHECK_IN_COOLDOWN_SECONDS` for each member, also safe for two codes at the same moment.
8. **Think about clocks.** Only your servers create and check the end time. The clock of the phone and the clock of the door do not matter.
9. **Update `last_seen_at`** at most once a minute. A gym wants to know that a door is silent.
10. **Decide what the door does without a network,** and write it down. Open for everybody, closed for everybody, or a list of the last members?

**Expected behaviour:** two phones show the same photo at two doors in the same second. One door opens.

**Done when**

- [ ] The code contains no name, no email address, and nothing that a stranger should not read
- [ ] Changing one character anywhere gives `invalid_code`
- [ ] `check-in.test.ts` passes, with `BASE_URL_2` too

---

## M8 — Feature flags

**Objective:** separate "deployed" from "turned on".

**Topics:** [Feature flags](../../14-production-engineering/02-feature-flags/), [Branching strategies](../../15-development-workflow/02-branching-strategies/), [Pull requests](../../15-development-workflow/05-pull-requests-and-code-review/)

### Steps

1. **Write the rule as a pure function:** flag, user ID and gym ID in, `true` or `false` out. `enabled: false` wins against everything. The formula for the bucket is in [openapi.yaml](openapi.yaml).
2. **Understand the formula:** why does the hash contain the name of the flag? Why does nobody lose a feature when 30% becomes 60%? Write both as tests.
3. **Add the management routes** with the operator key from `npm run create-operator-key`. Each change stores before and after in the same transaction.
4. **Read all flags into memory** in every process, every `FLAG_REFRESH_SECONDS`. A request never waits for the flag store.
5. **Plan the failures:** if reading fails, keep the last known rules. If there are none yet, every flag is off. Test it by hand, and look at the log: a silent flag store is dangerous.
6. **Add `GET /me/flags`** for the web app. Only names and values, only the visible ones.
7. **Now build "waitlist v2" behind the flag `waitlist-offers`:** instead of booking automatically, a person gets an offer and must accept it in time. Build it in at least three small pull requests to `main`. Each can be deployed, and each changes nothing for users.
   1. The new columns and states in the database, which nobody uses.
   2. `fillPlaces` can offer instead of book, chosen by `promotion`, and offers can expire.
   3. Joining the waitlist asks the flag and stores the answer in `promotion`.
8. **Ask the flag once,** when somebody joins. If you asked it at every step, a person could be halfway through the new process when it is turned off.
9. **Let offers expire** in the worker: find them, lock the class, set `expired`, call `fillPlaces`. An offered place is not free, so count it.
10. **Turn it on in your real system:** your own gym, then 10%, then 50%, then all. Look at a metric between the steps.
11. **Plan the end of the flag.** `release` flags need `expires_on`, and a metric shows flags that are over the date. Write the pull request that removes the old way.

**Expected behaviour:** you turn the flag off. New people wait as before, and nobody loses an open offer.

**Done when**

- [ ] The history of `main` shows the feature in small steps, with the flag off
- [ ] With the flag table renamed, the service starts and all flags are off
- [ ] ADR written: own table, against OpenFeature with a provider such as flagd or Unleash
- [ ] `feature-flags.test.ts` passes, with `BASE_URL_2` too

---

## M9 — Operations

**Objective:** you notice at 06:05 that nobody was charged at 06:00, and not at the end of the month.

**Topics:** [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/), [Operating workers](../../09-background-processing/09-operating-workers/), [Incident response](../../14-production-engineering/08-incident-response/)

### Steps

1. **Measure absence.** Errors are easy to see. A schedule that does not run is silent. The most important metric is the *age of the oldest due subscription*.
2. **Add more metrics:** requests by route, payments by result, undecided attempts and the age of the oldest, webhooks by result, check-ins by result, flag values and the age of the flag rules.
3. **Write a check of the money,** once a day: every paid invoice has one successful payment at the provider, and every successful payment has one invoice. It reports and never repairs.
4. **Shut down in the right order.** The API: `/readyz` gives `503`, wait for nginx, finish requests, close. The worker: take nothing new, finish the current batch, close. `SIGKILL` must be harmless, too.
5. **Restart the API** while you are signed in. You stay signed in.
6. **Write the seed script** and measure the targets. Save the results in `docs/perf/`.
7. **Build the dashboard** and four alerts: oldest due subscription, undecided payments, errors, wrong signatures.
8. **Write the runbooks:** "a member was charged twice", "nobody was charged this morning", "a staff member has lost the phone", "a door device was stolen".
9. **Practise one incident:** stop the provider for 20 minutes at the moment when 5,000 renewals are due. Write down what you saw, and when.

**Expected behaviour:** you stop all workers, and an alert fires within 10 minutes.

**Done when**

- [ ] The whole acceptance suite passes with three workers, `BASE_URL_2`, `API_RESTART_CMD`, `WORKERS_STOP_CMD` and `WORKERS_START_CMD`
- [ ] The session tests pass with short sessions (`SESSION_TEST`)
- [ ] After the suite, your check of the money finds no difference
- [ ] You have graded yourself with [rubric.md](rubric.md)

---

← [Project brief](README.md) · [Hints](hints.md) →
