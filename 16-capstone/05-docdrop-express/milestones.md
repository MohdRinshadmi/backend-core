# DocDrop — Build It Step by Step

> Eight milestones from an empty folder to a service that you can trust with other people's files. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--foundation) | Foundation | ●●○○ | 2 days |
| [M2](#m2--uploads-in-parts) | Uploads in parts | ●●●○ | 2–3 days |
| [M3](#m3--uploads-that-continue) | Uploads that continue | ●●●● | 3 days |
| [M4](#m4--quotas) | Quotas | ●●●○ | 1 day |
| [M5](#m5--downloads) | Downloads | ●●●○ | 1–2 days |
| [M6](#m6--sharing) | Sharing | ●●●○ | 2–3 days |
| [M7](#m7--files-from-strangers) | Files from strangers | ●●●● | 3 days |
| [M8](#m8--operations) | Operations | ●●●○ | 2 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/05-docdrop-express/acceptance/<file>
```

### A folder layout that works

```text
docdrop/
├── src/
│   ├── api.ts             # Express app 1: the API
│   ├── download-app.ts    # Express app 2: only /d/{token}
│   ├── server.ts          # starts and stops both
│   ├── worker.ts          # starts and stops the worker
│   ├── config.ts          # the only place that reads process.env
│   ├── http/              # middleware, problem details, cursor, validation
│   ├── accounts/  folders/  files/  uploads/  tus/  links/     # each: routes, service, queries
│   ├── access/            # the one function that decides about roles
│   ├── processing/        # detect type, picture, archive, and the thread that runs them
│   └── lib/               # db, redis, storage, logger, signed tokens
├── migrations/
├── tests/unit/  tests/integration/  tests/api/
├── docs/adr/  docs/explain/  docs/perf/  docs/runbooks/  docs/threat-model.md
├── compose.yaml  nginx.conf  Dockerfile  package.json  package-lock.json  openapi.yaml
```

**Rule of thumb:** only `lib/storage` knows S3, and only `access/` knows roles.

---

## M1 — Foundation

**Objective:** people can sign in and create folders, in a service that already starts, fails and logs properly.

**Topics:** [Request lifecycle](../../01-http-fundamentals/04-request-lifecycle/), [Errors and validation](../../03-api-development/02-errors-and-validation/), [Relational modeling](../../04-databases/01-relational-modeling/)

### Steps

1. **Build the skeleton.** The thirteen steps are in [ParcelTrack M1](../04-parceltrack-express/milestones.md#m1--foundation): project, checks, configuration, Compose, middleware, error handler, health, logs, CI. If you have built ParcelTrack, copy yours.
2. **Add SeaweedFS to Compose** with a private bucket. A small one-time service creates the bucket.
3. **Do not install `express.json()` for the whole app.** Add it to each route that expects JSON. Later, `/tus` receives gigabytes, and nothing may collect them first.
4. **Add accounts:** register, login, `GET /me`. Argon2id for passwords, a JWT for one hour. The same `401` for an unknown email and a wrong password, and the same duration too.
5. **Create the folder tables.** Registering creates the root folder in the same transaction. A partial unique index allows only one folder without a parent for each owner.
6. **Write one function for names:** length, forbidden characters, and `/` and `\` become `_`. Every name goes through it, for folders, files and tus metadata.
7. **Add the folder routes** for your own folders. Foreign folders give `404`.
8. **Put every permission question into one function,** `requireRole(user, folder, role)`. For now it only knows owners. In M6 you change this function, and no route.

**Expected behaviour:** a second person gets `404` for your folder, exactly as for a folder that does not exist.

**Done when**

- [ ] `docker compose up --wait` works on a fresh clone and creates the bucket
- [ ] Login takes the same time for known and unknown emails
- [ ] No route contains `owner_id ===`
- [ ] `foundation.test.ts` passes with `--test-name-pattern "M1"`

---

## M2 — Uploads in parts

**Objective:** a 5 GB file arrives, and your API sees none of its bytes.

**Topics:** [Object storage](../../10-search-file-handling/02-object-storage/), [Direct and resumable uploads](../../10-search-file-handling/03-direct-and-resumable-uploads/), [Background jobs](../../09-background-processing/01-background-jobs/)

### Steps

1. **Write `lib/storage`** with the few operations that you need. Create two S3 clients: one with `S3_ENDPOINT` for your own calls, one with `S3_PUBLIC_ENDPOINT` only for signing.
2. **Try it alone first.** A small script starts an upload, signs one part, sends it with `curl`, and finishes. Do this before you write any route. Most problems of this milestone are here.
3. **Choose object keys:** `files/<random ID>`. Never a name from a user.
4. **Add `POST /uploads`.** Write the row first, then call the storage. If the second step fails, there is a row that your cleaning job finds.
5. **Calculate the parts:** `UPLOAD_PART_BYTES`, or more if there would be over 10,000 parts.
6. **Sign the parts** with their exact size and a short life. Check that a part with another size is refused.
7. **Add `GET /uploads/{id}`.** The storage knows which parts are there. Ask it, and do not keep a second list.
8. **Add `complete`.** Lock the row of the upload. Ask the storage for the parts, compare numbers and sizes, put them together, and then create the file and the job. A second call finds the finished upload and returns the same file.
9. **Think about a crash in the middle:** the storage has put the parts together, and your process dies before `COMMIT`. What does the next `complete` find? Handle it, and test it.
10. **Write the first worker** with BullMQ. It reads the object as a stream, calculates the SHA-256, compares it, and sets `ready` or `rejected`. The type stays `application/octet-stream` until M7.
11. **Find lost jobs.** Every minute, look for files that have been `processing` for too long. This repairs a crash between `COMMIT` and the queue.
12. **Add cancelling and cleaning:** abort the upload in the storage as well. Add a lifecycle rule to the bucket as a second net.

**Expected behaviour:** close the client after 2 of 3 parts, open it again an hour later, and send only the third.

**Done when**

- [ ] You can explain each part of a signed address, and who checks it
- [ ] The network graph of the API stays flat during a large upload
- [ ] ADR written: why the client does not send the list of parts
- [ ] `direct-uploads.test.ts` passes with `--test-name-pattern "M2"`

---

## M3 — Uploads that continue

**Objective:** an upload survives any connection, and continues at the byte where it stopped.

**Topics:** [Direct and resumable uploads](../../10-search-file-handling/03-direct-and-resumable-uploads/), [Memory and streams](../../07-performance-scalability/04-memory-and-streams/)

### Steps

1. **Read the [tus protocol](https://tus.io/protocols/resumable-upload).** The core is one page. You need the extensions creation, expiration and termination.
2. **Decide: library or own code?** `@tus/server` with `@tus/s3-store` exists. Here you write it yourself, because streams are the lesson. Write an ADR about what you would do at work.
3. **Add `OPTIONS`, `POST` and `HEAD`** first. They move no bytes. Announcing uses the same service function as `POST /uploads`.
4. **Set up CORS for browsers.** They may send only the headers that you allow, and see only those that you expose.
5. **Write a transformer** that turns a stream of any chunks into blocks of exactly one part. Test it alone, with chunks of 1 byte, and with chunks that are larger than a part.
6. **Add `PATCH`:** check the headers, take the lock, read the body as a stream, send each full block as a part of a multipart upload, and then store the new offset.
7. **Keep the rest.** What is left at the end is smaller than 5 MiB, and S3 does not accept that as a part in the middle. Store it as a small object of its own. The next `PATCH` reads it first.
8. **Handle the break.** When the client disappears, your loop throws. Everything that has already arrived is still good. Store it, and then release the lock.
9. **Make the lock work across instances.** An upload can continue on another server. Decide what happens if a server dies while it holds the lock.
10. **End silent requests** after `UPLOAD_IDLE_SECONDS`. A phone in a tunnel does not say goodbye.
11. **Finish with the last byte,** through the same function as in M2.
12. **Check nginx and Node:** nginx must not collect the body, and Node has a time limit for whole requests that you need to change.

**Expected behaviour:** `sha256sum` of a file is right after ten breaks at random places.

**Done when**

- [ ] The memory of the API stays under 256 MB while 1 GiB runs through (`LARGE=true`)
- [ ] You tried it once with a real client, `tus-js-client`, and switched off the Wi-Fi
- [ ] `resumable.test.ts` passes, except the test marked M8, and with `BASE_URL_2` too

---

## M4 — Quotas

**Objective:** the numbers are right, no matter what happens at the same time.

**Topics:** [Isolation and locking](../../04-databases/06-isolation-and-locking/), [Idempotency](../../01-http-fundamentals/16-idempotency/)

### Steps

1. **Do it wrong on purpose.** Read the free space, compare, then write. Run 20 uploads at once and watch how many get in. Keep this test.
2. **Do it in one statement:** an `UPDATE` that adds to `reserved_bytes` only if it still fits. If it changes no row, there is no space.
3. **Draw the life of a byte:** reserved, used, free. Write down every event that moves it: complete, cancel, expire, reject, delete.
4. **Move it in the same transaction** as the change of status. The change of status decides who may move it: `UPDATE uploads SET status = 'cancelled' WHERE id = $1 AND status = 'uploading'`. Only the request that changes a row moves bytes.
5. **Choose one order for locks,** for example first the upload, then the user, and use it everywhere. Otherwise you get deadlocks.
6. **Limit open uploads** to 20 for each person. This check also needs a lock or a counter.
7. **Add `Idempotency-Key`** to `POST /uploads`. A phone that repeats the request must not reserve twice.
8. **End old uploads** with a repeated job. Two workers may do it at the same time without harm.
9. **Write a check** that compares the counters with the sum of the files, and reports a difference as a metric. It should never repair anything silently.

**Expected behaviour:** ten people click "delete" on the same file, and its size is freed once.

**Done when**

- [ ] The wrong version fails your test, and the right one passes it 100 times in a row
- [ ] After the whole acceptance suite, your check finds no difference
- [ ] ADR written: counters in the table, against calculating the sum for each request
- [ ] `quotas.test.ts` passes with `--test-name-pattern "M4"`

---

## M5 — Downloads

**Objective:** any size, any starting point, and nothing in memory.

**Topics:** [Downloads](../../10-search-file-handling/04-downloads/), [Content types](../../01-http-fundamentals/08-content-types/), [Memory and streams](../../07-performance-scalability/04-memory-and-streams/)

### Steps

1. **Write signed tokens** as a small library: purpose, ID, end time, HMAC-SHA256. The purpose is part of the signed text, so that a download address can never be used as a share link.
2. **Add `POST /files/{id}/download-url`.** It checks the role. A browser cannot send an `Authorization` header when somebody clicks a link, so the address itself must carry the permission.
3. **Start the second Express app** on its own port. It has one route, no JSON, no CORS, no login.
4. **Send the whole file first:** open the object, set the headers, connect both streams with `pipeline`.
5. **Write the parser for `Range`** as a pure function: header and size in, `whole`, `part` or `impossible` out. Test it with the table of the acceptance test.
6. **Pass the range on to the storage.** Do not read the file from the beginning to throw most of it away.
7. **Add `ETag` and `If-Range`.** Use the SHA-256. The `ETag` of the storage is something else for files in parts.
8. **Set the name** with a library for `Content-Disposition`. Try quotes, umlauts and `%`.
9. **Let the client leave.** Break off a download, and check that the stream from the storage is closed as well. Count running downloads in `downloads_active`.
10. **Decide what happens if the storage fails in the middle.** The `200` is already sent.
11. **Keep the addresses out of the logs,** in your log and in the one of nginx.
12. **Write an ADR:** through your service, or a redirect to a signed address of the storage? Compare headers, revoking, cost and load.

**Expected behaviour:** `curl -C -` continues a download that you stopped with Ctrl+C.

**Done when**

- [ ] The memory of the API stays under 256 MB while 1 GiB runs through (`LARGE=true`)
- [ ] A video starts in the middle, in a real browser player
- [ ] `downloads.test.ts` passes, and `foundation.test.ts` with `--test-name-pattern "M5"`

---

## M6 — Sharing

**Objective:** the right people see the right files, and the others do not even learn that they exist.

**Topics:** [Access control models](../../02-authentication-authorization/11-access-control-models/), [Safe methods](../../01-http-fundamentals/17-safe-methods/), [Encryption](../../08-security/10-encryption-and-tls/)

### Steps

1. **Write the table first:** action against role, as in [openapi.yaml](openapi.yaml). Turn it into a test before you write the code.
2. **Extend `requireRole`:** climb from the folder to the root with one recursive query, collect the roles of this person, and take the highest.
3. **Tell `404` and `403` apart:** no role at all is `404`, a role that is too low is `403`.
4. **Do not leak the way up.** Somebody who sees only a folder in the middle must not learn the ID of its parent.
5. **Add moving.** Check both places. Refuse circles, more than 20 levels, and moves to another owner.
6. **Make moving safe:** two moves at the same time can build a circle that neither of them sees. Lock the tree of the owner while you move.
7. **Check again at the end of an upload.** An hour has passed since the first check.
8. **Count for the owner.** Files of an editor use the space of the owner of the folder.
9. **Add share links.** The token is calculated from the row and the key, so you store no secret and can show the link again.
10. **Separate looking and using.** `GET` shows, `POST` uses. Count the use in one `UPDATE` with the condition `uses < max_uses`.
11. **Write the page for browsers** with one button and without scripts. Escape the names. Test it with a name that is an HTML tag.
12. **Measure the role check** with the seed data, 10 folders deep, and save the plan in `docs/explain/`.

**Expected behaviour:** you take a role away, and the next click of that person gives `404`.

**Done when**

- [ ] The table is tested completely, the denied cells above all
- [ ] A permission question costs one query, not one for each level
- [ ] ADR written: own table and recursive query, against OpenFGA or SpiceDB
- [ ] `sharing.test.ts` passes, and `foundation.test.ts` and `quotas.test.ts` with `--test-name-pattern "M6"`

---

## M7 — Files from strangers

**Objective:** look into every file, without trusting it and without being hurt.

**Topics:** [Threat modeling](../../08-security/01-threat-modeling/), [Dangerous input](../../08-security/09-dangerous-input/), [XSS](../../08-security/03-xss/), [MIME types](../../01-http-fundamentals/09-mime-types/), [Worker threads](../../07-performance-scalability/03-workers-and-cluster/), [Event loop](../../07-performance-scalability/02-event-loop/)

### Steps

1. **Draw the threat model first:** where do foreign bytes come in, who reads them, and what could they do there? One page, STRIDE, a control and a test for each threat.
2. **Detect the type** from the first bytes. Allow only the types from the contract, and map everything else to text or `application/octet-stream`.
3. **Compare with the ending.** If the name promises a picture, a PDF or a ZIP, the content must be one.
4. **Check pictures before decoding:** read width and height from the header, compare with `MAX_IMAGE_PIXELS`, then create the thumbnail as a new WebP file.
5. **Check archives:** number of entries, names, and then unpack every entry into nothing while you count. Stop when a limit is reached. Never believe the size that is written in the archive.
6. **Move the work into a thread pool,** with at most as many threads as CPU cores. Measure the event-loop lag of the worker before and after.
7. **Know why you need threads:** you can stop a thread that hangs. You cannot stop a promise. End each file after `PROCESSING_TIMEOUT_SECONDS`.
8. **Put walls around the worker:** its own container with a memory limit, no route to the internet, a user without rights, a read-only file system.
9. **Tell two kinds of failure apart.** A bad file is `rejected` at once and never repeated. A broken connection to the storage is repeated, and after several attempts it is `processing_failed`.
10. **Make it safe to repeat.** The worker can be killed at any line. The second run must end with the same result, one thumbnail and the right quota.
11. **Attack yourself** with the files of `file-safety.test.ts`, and with two of your own.

**Expected behaviour:** a ZIP bomb is rejected in seconds, and thumbnails of other people still appear meanwhile.

**Done when**

- [ ] The threat model has a test, or a reason why not, for each threat
- [ ] You killed the worker while it was working, and every file ended as `ready` or `rejected`
- [ ] A thread that hangs for ever costs one file, and not the worker
- [ ] `file-safety.test.ts` passes

---

## M8 — Operations

**Objective:** deploy during uploads, and nobody starts from the beginning.

**Topics:** [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [Dashboards](../../12-monitoring/06-dashboards/), [Operating workers](../../09-background-processing/09-operating-workers/), [Probes and rolling updates](../../11-devops/05-probes-and-rolling-updates/)

### Steps

1. **Add metrics:** requests by route, running downloads, bytes in and out, open uploads, processed files by result, *age of the oldest file in `processing`*, and the difference from your quota check.
2. **Shut down the API in the right order:** `/readyz` gives `503`, wait for nginx, end tus requests and store what has arrived, let downloads run for up to 25 s, then close the rest. Clients of both kinds continue on the other instance.
3. **Shut down the worker:** take no new jobs. Finish short ones, and give long ones back.
4. **Clean the storage:** a job deletes what is in `object_deletions`. Another one, once a day, looks for objects without a row that are older than a day, and only reports them at first.
5. **Write the seed script** with 20,000 folders and 200,000 files without content.
6. **Measure the targets** and save the results in `docs/perf/`.
7. **Build the dashboard** and three alerts: errors, old files in `processing`, and a storage that does not answer.
8. **Write the runbook:** "a user says that a file is missing", "the bucket is full", "nothing leaves `processing`". Add one page about backups: which one do you restore first, the database or the storage?

**Expected behaviour:** `docker compose restart api1` during an upload with `tus-js-client`, and the progress bar only pauses.

**Done when**

- [ ] The whole acceptance suite passes, with `BASE_URL_2`, `API_RESTART_CMD`, `WORKER_KILL_CMD` and `LARGE`
- [ ] After the suite, the bucket contains no object without a row
- [ ] You have graded yourself with [rubric.md](rubric.md)

---

← [Project brief](README.md) · [Hints](hints.md) →
