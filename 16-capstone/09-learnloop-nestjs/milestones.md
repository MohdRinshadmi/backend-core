# LearnLoop — Build It Step by Step

> Eight milestones from an empty folder to a video platform that survives its own workers. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--a-foundation-that-can-hear-the-same-thing-twice) | A foundation that can hear the same thing twice | ●●○○ | 3 days |
| [M2](#m2--gigabytes-past-the-api) | Gigabytes past the API | ●●●○ | 3 days |
| [M3](#m3--six-steps-and-a-board) | Six steps and a board | ●●●● | 5 days |
| [M4](#m4--workers-that-may-die) | Workers that may die | ●●●● | 4 days |
| [M5](#m5--a-kiosk-that-checks-tickets) | A kiosk that checks tickets | ●●●○ | 3–4 days |
| [M6](#m6--two-thousand-reports-per-second) | Two thousand reports per second | ●●●● | 3 days |
| [M7](#m7--fifty-and-not-fifty-one) | Fifty, and not fifty-one | ●●●○ | 2 days |
| [M8](#m8--operations) | Operations | ●●●○ | 2–3 days |

The times are a rough guide for evenings and weekends.

**For every milestone:** work on a short branch, write your own tests with the code, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/09-learnloop-nestjs/acceptance/<file>
```

### A folder layout that works

```text
learnloop/
├── src/
│   ├── main.ts                # starts the API
│   ├── origin.ts              # starts the private origin for the CDN
│   ├── worker-light.ts        # relay, flush of progress, clean-up, dead letters
│   ├── worker-video.ts        # takes steps from RabbitMQ
│   ├── config.ts              # the only place that reads process.env
│   ├── modules/
│   │   ├── accounts/  courses/  uploads/
│   │   ├── processing/
│   │   │   ├── domain/        # which step can begin? which attempt is the last? pure functions
│   │   │   ├── steps/         # probe, transcode, thumbnails, publish
│   │   │   └── ffmpeg.ts      # the only place that starts a program
│   │   ├── playback/          # signatures and playlists
│   │   ├── progress/          # ranges in domain/, Redis script, flush
│   │   └── enrollments/       # coupons, prices
│   └── platform/              # db, queue, storage, idempotency, logger, errors
├── migrations/
├── test/unit/  test/integration/  test/api/
├── docs/adr/  docs/explain/  docs/perf/  docs/runbooks/  docs/threat-model.md
├── rabbitmq/definitions.json  # exchange, queues, users
├── nginx/api.conf  nginx/cdn.conf
├── compose.yaml  Dockerfile  Dockerfile.video  package.json  package-lock.json  openapi.yaml  asyncapi.yaml
```

---

## M1 — A foundation that can hear the same thing twice

**Objective:** a service that starts, fails and logs properly, and in which a repeated request is no problem on any route.

**Topics:** [Idempotency](../../01-http-fundamentals/16-idempotency/), [Errors and validation](../../03-api-development/02-errors-and-validation/), [Caching headers](../../01-http-fundamentals/14-caching-headers/)

### Steps

1. **Do the set-up of a NestJS service** as in [HireHub, M1, steps 1 to 4 and 6 to 12](../07-hirehub-nestjs/milestones.md#m1--a-monolith-with-walls). If you have built HireHub or DeskFlow, copy it, and read every line again.
2. **Add accounts:** register and login, with Argon2id, a JWT, and a limit for wrong passwords that both instances share. Keep it small. This is not the topic here.
3. **Write a logging interceptor.** It knows the route, the person and the duration. Compare it with the middleware for access logs: which of the two sees a request that a guard refused? Write the answer down as a comment.
4. **Write the idempotency interceptor.** It reserves the key, runs the handler, stores the status and the body, and gives the same answer the next time. Mark the routes with a decorator.
5. **Think about the order.** Guards run before interceptors, and pipes after them. So when does a request with a wrong body reserve a key, and what do you do with it?
6. **Decide what happens after a crash** between "reserved" and "stored". A key that is blocked for a day is a bug.
7. **Add courses and lessons.** Ten new lessons at the same moment get the positions 1 to 10.
8. **Hide drafts** from everybody else, with `404`. After publishing, others get `403` when they try to change something.
9. **Set `Cache-Control` on purpose** for the catalog: `public` for what is published, `no-store` for a draft. The answer for a published course must not depend on who asks.
10. **Finish the CI:** format, lint, walls, types, tests with real services, `npm audit`, image build. Under 10 minutes.

**Expected behaviour:** ten equal requests with the same key arrive together. One course exists afterwards.

**Done when**

- [ ] `docker compose up --wait` works on a fresh clone
- [ ] You killed the process between "reserved" and "stored", and the key worked again after a time that you can name
- [ ] ADR written: what the interceptor stores, for how long, and for which answers
- [ ] `foundation.test.ts` passes with `--test-name-pattern "M1"`

---

## M2 — Gigabytes past the API

**Objective:** a file of 5 GB arrives, and the memory of your API does not notice.

**Topics:** [Object storage](../../10-search-file-handling/02-object-storage/), [Direct and resumable uploads](../../10-search-file-handling/03-direct-and-resumable-uploads/), [CORS](../../08-security/05-cors/)

### Steps

1. **Add the storage** to Compose with two private buckets: `uploads` for files from strangers, `media` for files that you made. Use only the S3 API.
2. **Announce an upload.** Check size and name, start a multipart upload at the storage, and save its ID. The key is a random ID, and never the name of the file.
3. **Sign the parts.** Each address is for one part and lives a few minutes. Sign with `S3_PUBLIC_ENDPOINT`, because the host is part of the signature.
4. **Show the state.** Ask the storage which parts are there. Do not write them down yourself, or you will have two truths.
5. **Complete it.** Compare the parts of the storage with your plan: number, size, no gap. Then complete the upload there, and create the video with its six steps in one transaction.
6. **Survive the crash in between.** The storage says "completed", and your transaction did not happen. What does the second try see? See [hints](hints.md#m2-uploads).
7. **Make it safe to repeat.** Ten clicks give one video.
8. **Cancel and expire.** Both also delete the parts at the storage, because you pay for them. A job in the light worker cleans up, and a lifecycle rule of the bucket catches what the job misses.
9. **Allow the browser** to talk to the storage: a CORS rule for the bucket, only for your origins, with `ETag` as an exposed header.
10. **Try it by hand** with a file of 2 GB. Pull out the network cable once.

**Expected behaviour:** `docker stats` shows the same memory for the API with a file of 1 MB and with one of 2 GB.

**Done when**

- [ ] No route of the API accepts more than 64 KB
- [ ] You killed the API during "complete", and the next try gave the video
- [ ] The lifecycle rule exists, and you can say what it costs if it is missing
- [ ] `video-upload.test.ts` passes, and `foundation.test.ts` with `--test-name-pattern "M1|M2"`

---

## M3 — Six steps and a board

**Objective:** a file goes in. A video comes out, or a clear reason why not.

**Topics:** [Message queues](../../06-backend-architecture/05-message-queues/), [Workflows](../../09-background-processing/08-workflows/), [Outbox and idempotent consumers](../../06-backend-architecture/08-outbox-and-idempotent-consumers/)

### Steps

**The board**

1. **Write the rules as pure functions:** given six steps with their states, which ones can begin now? What is the state of the video? Test them without any system: every order in which the three renditions can finish.
2. **Create `video_steps`,** one row for each step. This table is the workflow. RabbitMQ is only the bell.

**The bell**

3. **Declare exchange and queues** as in [asyncapi.yaml](asyncapi.yaml), from a file that RabbitMQ loads at the start. Quorum queues, durable, messages persistent.
4. **Ring the bell from the light worker.** A step that can begin and was not announced: send a message, wait until RabbitMQ confirms it, and *then* write `announced_at`. If the process dies in between, the message is sent twice. This is allowed.
5. **Look again.** A step that was announced long ago and that nobody has begun is announced once more. This repairs a RabbitMQ that lost everything.
6. **Write the consumer:** check the message, take the step (one `UPDATE` with a condition), work, save the result, confirm. Always in this order. Confirm last.
7. **Set prefetch to 1** for `video.transcode`. Try 10 once with two workers, and see who has work and who has not.

**The steps**

8. **Put FFmpeg behind one function.** A list of arguments, no shell, a time limit, a limit for its output, and a signal that ends it. It runs in its own image, as a normal user.
9. **`probe`:** download the file, compare SHA-256 if the client sent one, and ask `ffprobe` for format, length, size and sound. Allow only the formats from the [README](README.md#14-security-requirements). Save the result. Renditions that would be larger than the original are `skipped`.
10. **`transcode_*`:** H.264 and AAC, segments of 4 seconds, cut at the same moments in all three. Videos without sound exist.
11. **Do not trust the exit code.** A file that was cut off gives `0` and half a video. Compare the length of the result with the length from `probe`.
12. **Name the files by their content:** the SHA-256 is part of the key. First all files go to the storage, then all rows go into the database, in one transaction with "done".
13. **`thumbnails`:** one picture from a moment that is not black. The first frame usually is.
14. **`publish`:** check that everything is there, and put the video into the lesson. Only if no newer upload of this lesson is already there.
15. **Sort the errors.** "This file is broken" is an answer, and ends the video at once. "I cannot reach the storage" is a reason to try again. Everything unknown belongs to the second kind.
16. **Write the messages for teachers.** `moov atom not found` helps nobody.

**Expected behaviour:** you send the message for a finished step again, ten times. Nothing happens.

**Done when**

- [ ] The rules in `domain/` import nothing, and their tests take milliseconds
- [ ] You deleted all queues while a video was in work, restarted RabbitMQ, and the video got ready
- [ ] ADR written: choreography with a table, against a workflow engine such as Temporal. When would you change?
- [ ] `processing.test.ts` passes, and `foundation.test.ts` with `--test-skip-pattern "M8"`

---

## M4 — Workers that may die

**Objective:** you can shoot any worker at any time.

**Topics:** [Retries and dead letters](../../09-background-processing/04-retries-and-dead-letters/), [Long jobs](../../09-background-processing/05-long-jobs/), [Operating workers](../../09-background-processing/09-operating-workers/)

### Steps

1. **Give each step a lease.** Whoever takes a step writes their name and a time. While FFmpeg works, the worker makes the time longer, and writes the percent.
2. **Read the percent** from `-progress pipe:1`, divided by the length from `probe`. Write it every few seconds, and not for every line.
3. **Take a step only if it is free,** or if its lease is over. A message for a step that somebody else has goes back, with a delay.
4. **Check your name again at the end.** A worker that was asleep for two minutes may wake up and believe that it still owns the step. The last `UPDATE` contains its name and its attempt. If it changes no row, throw the work away.
5. **Know the timeout of RabbitMQ.** A message that is not confirmed within 30 minutes is given to somebody else. Your video of three hours needs more. Change the policy for this queue, and write down why.
6. **Wait between attempts** with the times in `RETRY_DELAYS_MS`, and a bit of chance. RabbitMQ has more than one way for this. Take one, and do not block a worker with `sleep`.
7. **Do the sum:** the times together are longer than one hour, so a break of the storage of one hour needs no human.
8. **Send it to the dead letters** after the last attempt. The light worker moves it from `video.dead` into the table.
9. **Add the paths for operators:** list, replay, delete. Replay sets the number of attempts back.
10. **Handle poison.** A message that is not valid goes to the dead letters at once. A message that kills the process is worse, because nobody is left to count. RabbitMQ counts for you: set a delivery limit.
11. **Shut down:** on SIGTERM, take no new message, end FFmpeg, give the lease and the message back, and leave. All of it within 30 seconds. A rendition of 40 minutes will not be finished in that time, so do not try.
12. **Clean the disk.** A killed worker leaves gigabytes in its temporary folder. Clean it at the start.
13. **Try everything by hand once:** `docker kill`, `docker stop`, storage off, RabbitMQ off, a full disk.

**Expected behaviour:** you kill the worker at 80% of the second rendition. The first one keeps its `finished_at`, and the second one gets attempt 2.

**Done when**

- [ ] You paused a worker for two minutes (`docker pause`), and its late result was refused
- [ ] A table in your docs shows for each failure: who notices it, after how long, and what the teacher sees
- [ ] ADR written: how you wait between attempts, with the ways that you did not take
- [ ] `worker-failures.test.ts` passes, once with all optional commands

---

## M5 — A kiosk that checks tickets

**Objective:** the storage hears about each segment once, and a stranger gets nothing.

**Topics:** [CDNs](../../05-caching/07-cdn/), [Caching headers](../../01-http-fundamentals/14-caching-headers/), [Broken access control](../../08-security/08-broken-access-control/)

### Steps

1. **Write `POST /lessons/{lesson_id}/playback`.** Check the right, sign an address, and write down who got one.
2. **Decide what a signature covers:** the video and the end. Not only the file, because a playlist has hundreds of them. Not the person, because the CDN does not know people.
3. **Write the private origin.** A second port, which only nginx can reach. It makes playlists from `media_files`, and gives out segments and posters from the storage.
4. **Make the playlists by request,** with a signed address for each segment. Master first: one line for each rendition, with a measured `BANDWIDTH`.
5. **Set up nginx as a CDN:** check the signature, *then* look into the cache. Try the wrong order once: a file in the cache opens for everybody.
6. **Choose the key of the cache.** The path belongs to it, and the signature does not. Otherwise each learner has a copy of their own, and your CDN is an expensive tunnel.
7. **Show `X-Cache`,** and do not keep playlists at all.
8. **Load a missing segment once,** also if a hundred people ask at the same moment.
9. **Answer ranges** from the cache, too.
10. **Send CORS headers** from the CDN, and only for your origins. Careful: the answer in the cache was made for *one* origin.
11. **Write down what you cannot stop.** Somebody who cancels can use the old address until it ends. Somebody who records the screen can do so for ever.
12. **Watch a video** in a real browser with the demo page of `hls.js`. Slow the network down, and see it change the rendition.

**Expected behaviour:** the second learner gets `X-Cache: HIT` for an address that nobody has used before.

**Done when**

- [ ] A graph or a table shows the requests to the storage for 100 learners: about as many as segments
- [ ] ADR written: signed addresses, against signed cookies, against asking the API for every segment
- [ ] `playback.test.ts` passes

---

## M6 — Two thousand reports per second

**Objective:** ten thousand people learn, and PostgreSQL yawns.

**Topics:** [Caching strategies](../../05-caching/02-caching-strategies/), [Redis](../../05-caching/03-redis/), [Load shedding](../../07-performance-scalability/11-load-shedding/)

### Steps

1. **Do it the obvious way first:** one `INSERT … ON CONFLICT` for each report. Measure with k6 how many your database can do, and what `GET /courses` feels like at the same time. Keep the numbers.
2. **Write the calculation** as a pure function: a list of ranges plus new ranges gives a list without overlaps. Add a property test: the order of the reports does not change the result.
3. **Decide what a report says.** "I am at 300" cannot be added to anything. "I played 295 to 300" can.
4. **Keep the changes in Redis.** One script takes a report, merges it, and marks the pair of learner and lesson as changed. One script, because two reports can come at the same moment.
5. **Read your own writes.** What was accepted is visible at once, so reading looks at both, Redis *and* PostgreSQL.
6. **Flush** every `PROGRESS_FLUSH_MS` in the light worker: take a few hundred pairs, write them in one statement, and remove them from Redis. But only if no new report came in the meantime.
7. **Make the flush safe to repeat.** The worker dies after writing and before removing. The next one writes the same again, and the result is the same.
8. **Check the right to report** without asking PostgreSQL 2,000 times a second. How old may the answer be?
9. **Set a limit** for pairs that wait. Above it, answer `503` with `Retry-After`. A player can send a report later. A person who wants to watch cannot wait.
10. **Decide without Redis:** `503` quickly, with a short timeout, and everything else goes on.
11. **Write down what can get lost.** Look at `appendfsync` of Redis, and at every place where a process can die. Put a number of seconds on each.
12. **Measure again** with the same scenario as in step 1.

**Expected behaviour:** you stop the light worker for a minute. Learners notice nothing. You start it again, and one minute of progress is saved in one second.

**Done when**

- [ ] Both measurements are in `docs/perf/`, with transactions per second of PostgreSQL
- [ ] A table names each kind of crash and the seconds that get lost
- [ ] ADR written: write-behind, against writing directly, against a stream
- [ ] `progress.test.ts` passes, once with `WORKER_METRICS_URL` and the commands for Redis

---

## M7 — Fifty, and not fifty-one

**Objective:** two hundred people want fifty coupons in the same second, and the sum is right.

**Topics:** [Isolation and locking](../../04-databases/06-isolation-and-locking/), [Transactions](../../04-databases/05-transactions-and-acid/)

### Steps

1. **Break it first.** Read `redeemed`, compare, write `redeemed + 1`. Send 200 requests, and count. Keep this test.
2. **Repair it with one statement:** an `UPDATE` with the limit in its condition. It changes one row or none.
3. **Let the database guarantee it, too,** with a `CHECK`. If your code is wrong one day, it gives an error, and not a fifty-first discount.
4. **Think about the rest of the transaction.** Enrollment and coupon belong together. In which order do you touch them, so that a person who is already enrolled uses no coupon?
5. **Think about the lock.** All 200 wait for the same row. So keep the transaction short: no request to other systems, no hashing, nothing slow. Measure how long the last one waits.
6. **Handle the double click** with a unique index for active enrollments, and turn its error into `already_enrolled`.
7. **Cancel.** Ten clicks give one use back. Which statement decides who was first?
8. **Calculate prices in whole cents.** Write the rule for rounding down, and test it with 1% of 9.99.
9. **Let the instructor change the limit** while people enroll.
10. **Compare three ways in an ADR:** the conditional `UPDATE`, `SELECT … FOR UPDATE`, and `SERIALIZABLE` with a second try. Measure all three with 200 people.

**Expected behaviour:** 50 people are enrolled, and 150 get `coupon_exhausted` within a second.

**Done when**

- [ ] The table with three measurements is in the ADR
- [ ] `SELECT count(*)` of active enrollments with a coupon is always equal to `redeemed`. A test compares them
- [ ] `coupons.test.ts` passes

---

## M8 — Operations

**Objective:** you know that videos are late before Tara writes an email.

**Topics:** [Operating workers](../../09-background-processing/09-operating-workers/), [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [SLOs and alerting](../../12-monitoring/09-slos-and-alerting/)

### Steps

1. **Add metrics for the work:** duration of each step by its result, age of the oldest waiting step, number of dead letters, pairs that wait in Redis, age of the last flush, refused reports, hits and misses of the CDN.
2. **Choose the right number for an alert.** A queue with 500 messages can be fine, and one with 3 can be stuck. The *age* of the oldest one tells you.
3. **Scale the video workers** by hand from one to three during a load. Which number would you give to an autoscaler?
4. **Follow one video** through the logs, from the request to `publish`, with one request ID.
5. **Write the seed script** for the full amount.
6. **Measure the targets** from the [README](README.md#9-performance-targets). Results go to `docs/perf/`, plans to `docs/explain/`.
7. **Build the dashboard** and four alerts: steps that wait too long, new dead letters, a flush that is late, a hit rate that falls.
8. **Write the runbooks:** "videos do not get ready", "a dead letter arrived", "the disk of a worker is full", "RabbitMQ lost its data".
9. **Deploy under load:** videos in work, learners watching, players reporting. Nothing fails, and no step is lost.
10. **Clean up the storage.** Which files belong to no video any more? Write a job that first only lists them, and deletes after a week.
11. **Write the threat model** with the table from the [README](README.md#14-security-requirements), and one test for each line.

**Expected behaviour:** you stop all video workers. After five minutes, an alert says how long the oldest video has been waiting.

**Done when**

- [ ] The whole acceptance suite passes with all variables
- [ ] The deployment under load is written down, with numbers
- [ ] You have graded yourself with [rubric.md](rubric.md)

---

← [Project brief](README.md) · [Hints](hints.md) →
