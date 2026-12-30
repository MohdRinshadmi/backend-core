# PayWave — Hints

> Read a section only when you are stuck there. Each hint points in a direction. None is a full solution.

## Architecture

- **Decide in one place.** Only the ledger may say yes to money. Everything else may be old, away, or wrong for a second, and no cent is lost.
- **For every copy, ask three questions:** what is it a copy of, how old may it be, and how do I throw it away and build it again?
- **An event is a letter to somebody in ten years.** Write only what has happened, with words that are still true then, and nothing that somebody may want to have deleted.
- **"I don't know" is an answer.** A timeout at the bank is not a no.
- Four services do not mean four repositories. One Nest monorepo, one image for each app, or even one image with four commands.

## M1: threats and foundation

- STRIDE with an example for each letter: a pod says it is the API (S), somebody updates an event (T), "I never sent this" (R), an IBAN in a log (I), a million sign-ins with Argon2 (D), an operator adds a passkey for a customer (E).
- Argon2id costs memory on purpose. Fifty sign-ins at the same time with 64 MB each are 3.2 GB. Limit how many run at once, and set the memory limit of the pod to match.
- For an email that does not exist, check the password against a fixed hash. Otherwise, the time tells the secret.
- `ValidationPipe` with `transform: true` does not turn `"100"` into `100`. `enableImplicitConversion` does, and for money you do not want this.
- A Nest exception filter with `@Catch()` sees everything, also what does not come from you. Map known errors, and give all others the same `500` without details.
- A certificate for `localhost` needs a name in `subjectAltName`. The common name is not looked at any more.
- Node trusts your CA with `NODE_EXTRA_CA_CERTS`. The variable is read once, at the start. Never use `NODE_TLS_REJECT_UNAUTHORIZED=0`, not even "for a moment".
- HSTS on `localhost` is remembered by your browser for *all* ports of `localhost`. Use `curl`, or a separate browser profile.

## M2: the second factor

- TOTP: accept the step before and after the current one, because clocks differ. Then save the step that was used: `UPDATE … SET last_step = $2 WHERE account_id = $1 AND last_step < $2`. One row or none.
- Count *before* you check: raise the counter with a condition (`failures < 5`), look at the code, and set it back to 0 if it was right. With twenty requests at once, only five get as far as looking.
- What if a right code arrives as number six? Locked is locked. Otherwise, the lock tells the thief that this one was right.
- A recovery code is random with at least 50 bits, so a fast hash is good enough. A six-digit code never needs to be saved.
- `expectedChallenge` of `@simplewebauthn/server` may be a string or a function. Take the challenge from your own table, and delete it with `DELETE … RETURNING`. Then it works once.
- The challenge for a payment: a random part, and a hash of transfer ID, amount and recipient. Save the random part with the transfer, and calculate the rest again when the answer comes. If somebody changed the amount in between, it does not match.
- `userVerification: "required"` in the options is a wish to the browser. `requireUserVerification: true` in the check is the rule.
- The counter of a passkey is 0 for ever on many phones, because the passkey is synchronised. Only refuse if it was greater than 0 before and did not grow.
- The limit for 24 hours: two payments of €300 at the same moment both see "€0 so far". Lock the row of the account, or let one statement count and insert.

## M3: the ledger

- `decide` gets everything as arguments, also the time. No `new Date()` and no random IDs inside. Otherwise, a replay is not a replay.
- Two streams in one transaction: always write them in the same order, for example sorted by ID. Two payments in opposite directions then wait, but never for each other.
- `INSERT` with a version that exists gives error code `23505`. Look at the name of the constraint: stream and version means "read again", and the ID of the command means "this was done already, give the old answer".
- After an error, a transaction in PostgreSQL is over. Begin a new one for the next attempt, with a small random pause.
- Only the sender has a rule that needs the newest balance. Whoever receives can always receive, except when the wallet is closed. So for the popular shop, there is no need to decide again: take a lock on the row of the stream, take the next version, and write. Waiting for 2 ms is better than twenty lost races.
- A snapshot is `state` and `version`. Load it, and then only the events after it. Save a number for the format, and ignore snapshots with another number.
- Double entry: wallets, bank, payouts in transit. A deposit takes from "bank" and gives to a wallet. A payout goes from the wallet to "in transit", and from there to "bank", or back.
- The trial balance at one position: one single statement sees one state of the database. Two statements need `REPEATABLE READ`.
- fast-check: `fc.commands` with a simple model (a `Map` from wallet to cents) next to the real thing. When it finds something, it prints a seed and a path. Copy both into a normal test.
- Survivors of Stryker are often `<` against `<=`. Is there a test in which somebody sends exactly everything they have?
- Take away the right to `UPDATE`, `DELETE` *and* `TRUNCATE`. The owner of a table can always do everything, so the service must not be the owner. Migrations run with another user.

## M4: projections

- Why an event gets lost: a sequence gives numbers when they are asked for, and a transaction shows its rows when it commits. These are two different orders.
  - The simple way: `pg_advisory_xact_lock` just before the insert. Then commits happen in the order of the numbers. It costs you parallel commits. Measure it: 300 per second are possible.
  - The other way: save `pg_current_xact_id()` in each row, and read only rows below `pg_snapshot_xmin(pg_current_snapshot())`. Then you must also read in the order of transaction and position, and not of the position alone. Find out why.
  - Gaps are normal: a transaction that was rolled back has used its number. "Wait until the gap is closed" waits for ever.
- Position and tables in one transaction: this is "exactly once", because both are in the same database. With a table in Redis, you would not have it.
- Two copies: a lock at the session level (`pg_try_advisory_lock`). It ends with the connection. Does your copy notice when it has lost its connection?
- Waiting for a position: `LISTEN` on one connection for each process, and a list of waiting requests in memory. Asking every 25 ms is a good beginning, and is maybe enough.
- "The balance after this entry" needs all entries of one wallet in order. If you ever work in parallel, divide by wallet.
- A rebuild: `balances_v2`, its own position, from 0. When it is less than one group behind, take the lock of the projector, do the rest, and change `table_version`. Requests read the version at their start, so delete the old table some minutes later.
- A cursor for pages: position of the event, and side. Never an ID of the table, because it is different after a rebuild.
- A rebuild with 2,000,000 events is slow if there is one `INSERT` for each. Work with groups and `unnest`, and create indexes at the end.

## M5: the bank

- `Transform` streams of Node and `pipeline()` hold one piece at a time. A `for await` with a list that only grows does not.
- A line may be cut in the middle of a piece. Keep the rest for the next one. Take a finished CSV reader, and test it with pieces of 7 bytes.
- Check the last line *before* the first comparison. This is why the file is saved first.
- To continue after a crash, save the number of lines done and the differences in the same transaction.
- "Missing at the bank": all entries of this settlement in the ledger without a match in the file. Do it at the end, with one statement, after all lines are in a table.
- The same line twice: count how often each reference comes. Which of them is the match?
- A payout that gets no answer has the state "maybe". Ask again with the same key, for ever, with longer pauses, and with an alert after an hour. It never becomes "returned" because of time.
- Once a night with two copies: a row with the date and a unique constraint. Who inserts it does the work.

## M6: passports and walls

- `requestCert: true, rejectUnauthorized: true` for the server, `cert`, `key` and `ca` for the client. If only one side checks, it is not mTLS.
- The name is in `subjectAltName` of `req.socket.getPeerCertificate()`. Compare it exactly. `includes("api")` also accepts `not-the-api`.
- **The kubelet has no certificate.** So `/healthz` and `/readyz` need a second port without TLS, which only answers these two routes. Do not open it for other pods.
- `server.setSecureContext()` changes the certificate for new connections, and open ones continue. For the client, create a new `Agent`, and close the old one when it is quiet.
- A mounted Secret is changed some time after the certificate, often within a minute. Files are exchanged through a link, so watch the folder and not the file. Or simply read it again every minute.
- Let the CA be only for this purpose. If your public CA signs a certificate for somebody else, they must not get into the ledger with it.
- Users from Vault: every new one is another user for PostgreSQL. Who owns the tables? Create one role with the rights, and make each new user a member (`GRANT ledger_app TO "{{name}}"`).
- Exchange the pool: create the new one, send new requests there, and `end()` the old one, which waits for what is running. Begin at two thirds of the time.
- When a user was taken away, open connections may live on, or end in the middle. Both must be fine: the ID of the command makes another attempt safe.
- With network policies, the first thing that breaks is DNS. Allow port 53, UDP and TCP, to `kube-system`.
- Policies are ignored without a word if the network of your cluster does not support them. So write the test with the intruder first, and see it get through.
- `openssl s_client -connect localhost:8443 -tls1_1` often fails because of your own OpenSSL. `-cipher "DEFAULT@SECLEVEL=0"` makes sure that the server says no.

## M7: encryption

- Transit gives back text like `vault:v3:…`. The number is the version of the key. So you always know what is still old.
- Binding to the row: create the key with `derived=true`, and give the account ID as `context`. Decrypting with another context fails. `associated_data` has the same effect, but look at the parameters of `rewrap` in the [documentation](https://developer.hashicorp.com/vault/api-docs/secret/transit) before you choose it.
- The index for the search needs a key of its own. If you change it, every index changes, and nobody finds anybody. Transit makes an HMAC with the newest version unless you name one (`key_version`). So either never rotate this key together with the other one, or save two indexes for some time.
- Bring a phone number into one form (E.164) before you make the HMAC.
- `rewrap` works in groups with `batch_input`, and never shows you the plain text. A job that rewraps needs no right to decrypt.
- Between reading an old value and saving the new one, the customer may have changed it: `UPDATE … WHERE iban_encrypted = $old`.
- Raise `min_decryption_version` only when no old version is left in the tables. And in the backups? Write down what you decide.
- Deleting somebody: the names come from `accounts` when you read, and are not copied into `entries`. Then forgetting is one `UPDATE`, and not one million.
- Backups still contain the person until they are too old. This is usual, if you say for how long, and if a restore deletes the person again. Keep a list with only the IDs of those who have left.

## M8: promise and law

- The `traceparent` goes into the metadata of the event, next to the data. The projector works with groups, so it makes one span for each event, or a link to it.
- Attributes that show too much: `db.query.text` with values, `url.full` with a query, headers. Remove them in the collector, too, for everybody.
- A `409 insufficient_funds` is a good answer. Only `5xx` and slow ones are bad. What about a `503` that your own gateway gives?
- Few payments at night: one error of five is 20%. Add "and at least … payments in this time" to the alert, and test it.
- `BooksDoNotAgree`: `paywave_ledger_imbalance_minor != 0`. And a second one for a job that is dead: `time() - last_success > 300`. `absent()` helps if the metric is gone.

## M9: canary

- Two Services, `stable` and `canary`, both in your `HTTPRoute` with weights. The plugin changes the weights, so your Helm chart or Argo CD must not change them back.
- The analysis needs to know the new version: `podTemplateHashValue: Latest` as an argument, and the hash as a label on your metrics.
- No requests, no result: the query gives an empty list, and `result[0]` is an error. Decide what this means, and write it into the query (`or vector(0)`) or into the condition.
- An analysis in the background runs next to all steps. An analysis as a step runs only there. You want the first one, from the first step on.
- 1% of errors with 30 requests: one single error is 3%. Wait for enough requests, or allow a few failures with `failureLimit`.
- After it was stopped, all people are back at the old version, but the Rollout still wants the new one. It is "degraded" until you give it a good one.
- A canary finds errors and slowness. It does not find wrong amounts. The trial balance and the check of wallets do, so they may stop a release, too.
- Events: a new field is optional for ever. An upcaster turns version 1 into version 2 while reading. The old service ignores what it does not know, and this must have a test.

## M10: the worst day

- `archive_timeout` is five minutes in CloudNativePG if you say nothing. With the time for the upload, you are above an RPO of five minutes. Set it to one minute.
- A new cluster with `bootstrap.recovery` and `recoveryTarget.targetTime`. Always with a time zone. It needs a base backup that was *finished* before this time.
- The new cluster must not archive into the place of the old one. Give it another `serverName`. The operator refuses otherwise, and the pod waits with "Expected empty archive".
- If the log ends before the time that you want, PostgreSQL stops with "recovery ended before configured recovery target was reached". If the old database is still alive, `SELECT pg_switch_wal()` sends the last piece into the archive.
- The projections are newer than the ledger now, and the next event gets a position that they have seen already. They skip it, and nobody notices. So after a restore, all projections are built again. Do it always, and not only when it looks wrong.
- The same for snapshots, for `Ledger-Position` in the phones of customers, and for payouts that the bank has made after this moment. Go through the list aloud.
- A new "generation" for the ledger, as a part of the position, makes old positions from before the restore easy to recognise. This is a nice extension.
- If ledger and API are in one PostgreSQL cluster, a restore brings back old sessions, and people who have left. Which jobs must run before you open the door?
- Practise with a clock, and write down every minute in which you were searching for something. Most of the RTO is searching.

## Finding a bug

| You see | Look at |
|---------|---------|
| `total` is not 0, for a moment | Two statements in `READ COMMITTED` |
| `total` is not 0, and stays like this | Two streams in two transactions, or a side without its partner |
| Below zero | The balance was read from the projection, or from a snapshot without the events after it |
| Many `409` for a popular wallet | You decide again for somebody who only receives |
| Payments hang, and then there is `deadlock detected` | Streams in different orders |
| One entry is missing in a projection, only sometimes | Order of commits. See M4 |
| An entry twice after a restart | Position saved in another transaction |
| Everybody waits for 2 seconds | The projector is dead, or it does not wake up |
| A code is accepted twice | Checked, and then saved, in two steps |
| A passkey works in the browser, and not in the test | Origin with or without port, and `rpID` with a port |
| `UNABLE_TO_VERIFY_LEAF_SIGNATURE` | `NODE_EXTRA_CA_CERTS` is missing, or was set too late |
| Pods never become ready after mTLS | The probe of the kubelet has no certificate |
| `permission denied for table events` after an hour | A new user from Vault that is not a member of the role |
| Nobody is found by phone number after a rotation | The HMAC uses the new version |
| The canary stays at 10% for ever | A pause without a time, or an analysis without data |
| After the restore, new payments are missing in the statement | The projection believes that it has seen them |

---

← [Milestones](milestones.md) · [Rubric](rubric.md) →
