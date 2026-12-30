# Project 09 — LearnLoop

> A teacher uploads one file. Twenty minutes, eleven messages and two crashed workers later, ten thousand people can watch it. And nobody noticed the crashes.

**Stack:** NestJS 12, TypeScript, PostgreSQL, RabbitMQ, Redis, S3 storage, FFmpeg, nginx · **Level:** Intermediate · **Milestones:** 8

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract, with the table of rights and the rules for the files of the player |
| [asyncapi.yaml](asyncapi.yaml) | The messages in RabbitMQ |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished service, and three small videos |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

LearnLoop is a place for video courses. Instructors upload videos and sell courses. Learners enroll, watch, and continue tomorrow where they stopped today.

A video from a camera is no video for a website. It is too large, in the wrong format, and it comes in one piece. So every upload goes through six steps: look at it, make three sizes, take a picture, publish. This takes minutes or hours, and it happens on other machines than your API.

Three things make it hard. Work that takes an hour *will* be interrupted, so the system must continue and not begin again. A video costs money for every byte, so a CDN delivers it, but only to people who paid. And ten thousand players report every five seconds how far they are, which is more than your database wants to hear.

## 2. A day with LearnLoop

- Tara uploads 3 GB from a train. The connection breaks four times.
- Somebody uploads a file called `lesson.mp4`. It is a text file that points to `/etc/passwd`.
- A file has a header that promises 60 minutes. It ends after 35. FFmpeg says that everything is fine.
- A worker is at 80% of a rendition when its machine disappears.
- You deploy at 15:00. Nine videos are being processed.
- The object storage is away for 50 minutes. Nobody has to press a button afterwards.
- Lena sends a link of a video to a friend. It works for a while, and then it does not.
- Monday, 20:00. Everybody learns at the same time, and the database gets 2,000 reports a second.
- "50 people get 50% off." At 12:00:00, two hundred people click.

## 3. Who uses it

| User | Can |
|------|-----|
| Visitor | Read published courses, watch previews |
| Learner, somebody who is enrolled | Watch all lessons, save progress, cancel within 14 days |
| Instructor, somebody who made the course | Upload videos, publish, create coupons |
| Operator | See messages that nobody could process, and try them again |

There are no roles for people. Everybody can teach one course and learn in another one.

## 4. Real-world analogy

**A print shop.**

A customer brings a manuscript to the counter. The person there does not print it. They write a job card and put it into a tray (**a message in a queue**). Heavy boxes do not go over the counter at all. The customer gets a pass and brings them directly to the warehouse (**presigned upload**).

In the back, one person checks the manuscript, three machines print three sizes at the same time, then somebody makes the cover, and then it goes to the shop window (**a workflow**). On the wall hangs a board with every job and every step (**the state in PostgreSQL**). The cards only say "go and look". If a card is lost or comes twice, the board still tells the truth.

If a printer gets ill in the middle of a book, the next one looks at the board and repeats only this one book (**idempotent steps**). A card that nobody can read goes into a red tray, where the boss looks at it (**dead letters**).

Readers do not come to the print shop. There is a kiosk in every town (**the CDN**), and the kiosk asks for a ticket with today's date (**signed addresses**).

## 5. Scope

- Courses with lessons, drafts and previews
- Uploads in parts, directly to the object storage
- A workflow with six steps on RabbitMQ, with retries, dead letters and a way back
- HLS in three sizes, behind a cache, with signed addresses
- Progress for many learners, with write-behind
- Coupons with a limit that holds

## 6. Not in scope

| Left out | Why |
|----------|-----|
| A web app and a player | Any HLS player works, for example the demo page of `hls.js` |
| Payments | Practised in [GymFlow](../06-gymflow-express/) and [SplitEasy](../03-spliteasy-fastapi/). LearnLoop only writes down the price, and sends an invoice at the end of the month |
| Refresh tokens and roles | Practised in [ClinicBook](../01-clinicbook-fastapi/) |
| Copy protection (DRM) | Costs a licence. Signed addresses stop sharing of links. They do not stop recording the screen |
| Subtitles from speech | A good extension: one more step in the workflow |
| Live video | Another problem, with other tools |
| Fair turns between instructors | Practised in [DeskFlow](../08-deskflow-nestjs/) |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | The bytes of a video never go through the API. The service asks the storage which parts are there, and does not believe the client |
| F2 | A video goes through `probe`, three renditions side by side, `thumbnails` and `publish`. Each step is visible with its state, attempts and percent |
| F3 | A file that is no video, is damaged or was changed fails once, with a reason that a teacher understands |
| F4 | A step that was done is never done again. Messages may come twice, late or in the wrong order |
| F5 | If a worker dies, only its open step is repeated. A deployment loses nothing |
| F6 | If a system around it is away, a step waits and tries again for more than one hour. After that, an operator can start it again with one request |
| F7 | A message that nobody can read stops nothing |
| F8 | A new video replaces the old one only when it is ready |
| F9 | Only learners, the instructor, and everybody for previews get addresses. An address ends, and opens one video only |
| F10 | All people share one copy of a segment in the CDN |
| F11 | Progress can be read at once, counts every second of the video once, and does not go back because of an old report |
| F12 | A coupon is never used more often than its limit, and a failed enrollment uses none |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- Two API instances, one light worker, and as many video workers as you like. Adding one needs no change in the code.
- PostgreSQL is the truth about videos and enrollments. If RabbitMQ loses all messages, processing continues by itself within a minute.
- If Redis is down, only progress stops. If RabbitMQ or the workers are down, people still watch, enroll and upload.
- What can get lost: if Redis dies, the progress of the last second. If the service dies, nothing. Write down how you know.
- A video worker has no secrets except the ones for the storage, the queue and the database. FFmpeg reads files from strangers, so it runs with limits for time, memory and processes.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| `GET /courses`, 300 req/s | p95 under 50 ms | k6, 5 min |
| `POST /lessons/{lesson_id}/playback`, 100 req/s | p95 under 80 ms | k6 |
| Progress: 10,000 learners, one report each per 5 s | p95 under 50 ms | k6, 2,000 req/s |
| Rows written for this load | under 2,200 per second at 5 s, and one statement for each 500 or more | `/metrics` of the light worker |
| Segments from the cache | hit rate over 95% for 100 learners in one lesson | `X-Cache` in the nginx log |
| Processing | one minute of 720p video in under 60 s, all steps, one worker with 2 vCPU | `long.mp4`, and a real recording |
| From "upload complete" to the first running step | p95 under 1 s with an idle worker | Metrics |
| Seed data | 2,000 courses, 20,000 lessons, 100,000 learners, 1,000,000 rows of progress | Count query |

One row per learner every 5 seconds is still 2,000 rows per second. The gain is not the number of rows. It is the number of transactions. Think about that before you read [M6](milestones.md#m6--two-thousand-reports-per-second).

## 10. Architecture

```mermaid
flowchart LR
  teacher([Instructor]) -->|JSON| api[API, two instances]
  teacher -->|parts of the video| s3[(Object storage<br/>uploads, media)]
  api --> pg[(PostgreSQL<br/>courses, steps, coupons)]
  api -->|progress| redis[(Redis)]
  redis --> light[Light worker<br/>relay, flush, clean-up]
  light --> pg
  light -->|step can begin| mq[[RabbitMQ<br/>4 queues, dead letters]]
  mq --> video[Video workers<br/>FFmpeg]
  video --> s3
  video --> pg
  learner([Learner]) -->|get addresses| api
  learner -->|playlists, segments| cdn[nginx as CDN<br/>checks signatures, keeps files]
  cdn -->|only on a miss| origin[Private origin] --> s3
```

### Which part knows what

| Part | Knows | Does not know |
|------|-------|---------------|
| PostgreSQL | Which steps are done, who works on one, and until when | Who is waiting in a queue |
| RabbitMQ | That somebody should look at a step | Whether the step still needs work |
| Redis | The progress of the last seconds | Anything older |
| CDN | Whether a signature is right | People, courses and rights |

## 11. Data model

```mermaid
erDiagram
  USERS ||--o{ COURSES : teaches
  COURSES ||--|{ LESSONS : has
  LESSONS ||--o{ UPLOADS : receives
  UPLOADS ||--o| VIDEOS : becomes
  VIDEOS ||--|{ VIDEO_STEPS : "goes through"
  VIDEOS ||--o{ MEDIA_FILES : has
  COURSES ||--o{ COUPONS : offers
  USERS ||--o{ ENROLLMENTS : has
  COUPONS |o--o{ ENROLLMENTS : reduces
  USERS ||--o{ PROGRESS : makes
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `lessons` | `course_id`, `position`, `video_id` | `(course_id, position)` is unique. `video_id` is what learners see |
| `uploads` | `lesson_id`, `storage_key`, `storage_upload_id`, `size`, `status`, `expires_at` | |
| `videos` | `upload_id`, `lesson_id`, `sequence`, `status`, `duration_seconds`, `failure_code` | `upload_id` is unique, so a double click makes one video |
| `video_steps` | `video_id`, `name`, `status`, `attempts`, `worker_id`, `lease_until`, `percent`, `announced_at` | Key `(video_id, name)` |
| `media_files` | `video_id`, `rendition`, `number`, `storage_key`, `seconds`, `size` | Key `(video_id, rendition, number)` |
| `dead_letters` | `queue`, `reason`, `payload`, `error`, `replayed_at` | |
| `coupons` | `course_id`, `code`, `max_redemptions`, `redeemed` | `(course_id, lower(code))` is unique, and `CHECK (redeemed BETWEEN 0 AND max_redemptions)` |
| `enrollments` | `user_id`, `course_id`, `coupon_id`, `price_minor`, `status` | One active row for `(user_id, course_id)` |
| `progress` | `user_id`, `lesson_id`, `position_seconds`, `watched`, `completed_at`, `version` | Key `(user_id, lesson_id)` |

## 12. Important sequences

### One step, and a worker that dies

```mermaid
sequenceDiagram
  participant Q as RabbitMQ
  participant A as Worker A
  participant DB as PostgreSQL
  participant S as Storage
  participant B as Worker B
  Q->>A: transcode_720 of video 7
  A->>DB: take the step, lease for 60 s
  loop every few seconds
    A->>DB: percent, and a longer lease
  end
  A-xA: dies at 80%
  Q->>B: the same message, not confirmed
  B->>DB: take the step?
  DB-->>B: no, the lease of A is still valid
  B->>Q: later, please
  Q->>B: again
  B->>DB: take the step, attempt 2
  B->>S: files, with names made of their content
  B->>DB: done, if I still have the lease. Next steps can begin
  B->>Q: confirm
```

### Watching

```mermaid
sequenceDiagram
  participant P as Player
  participant A as API
  participant C as CDN
  participant O as Private origin
  P->>A: POST /lessons/3/playback
  A->>A: enrolled? video ready?
  A-->>P: signed address, valid for 4 h
  P->>C: master and media playlist
  C->>O: always, nobody keeps a playlist
  O-->>P: segments with their own signatures
  P->>C: segment 1
  C->>C: signature right, and not over?
  alt somebody watched it before
    C-->>P: from the cache, HIT
  else
    C->>O: load once, then keep it for a year
    C-->>P: MISS
  end
```

### Progress

```mermaid
sequenceDiagram
  participant P as Players
  participant A as API
  participant R as Redis
  participant W as Light worker
  participant DB as PostgreSQL
  P->>A: 2,000 reports per second
  A->>R: one script: merge, mark as changed
  A-->>P: 204
  loop every 5 s
    W->>R: take what has changed
    W->>DB: one statement for 1,000 rows
    W->>R: forget what is saved, if nothing new came
  end
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/register`, `POST /auth/login` | everybody | Accounts |
| `GET /courses`, `GET /courses/{course_id}` | everybody | The catalog |
| `POST /courses`, `PATCH /courses/{course_id}`, `POST /courses/{course_id}/lessons`, `GET /me/courses`, `GET /lessons/{lesson_id}` | instructor | Build a course |
| `POST /lessons/{lesson_id}/uploads`, `GET /uploads/{upload_id}`, `POST /uploads/{upload_id}/part-urls`, `POST /uploads/{upload_id}/complete` | instructor | Upload a video |
| `GET /videos/{video_id}` | instructor | Watch the steps |
| `POST /lessons/{lesson_id}/playback` | learner, preview | Addresses for the player |
| `PUT /lessons/{lesson_id}/progress`, `GET /courses/{course_id}/progress` | learner | How far am I? |
| `POST /enrollments`, `DELETE /enrollments/{enrollment_id}`, `GET /me/enrollments` | learner | Enroll and cancel |
| `POST /courses/{course_id}/coupons`, `PATCH /coupons/{coupon_id}` | instructor | Discounts |
| `GET /operations/dead-letters`, `POST /operations/dead-letters/{dead_letter_id}/replay` | operator | Repair |
| `GET /healthz`, `GET /readyz`, `GET /version`, `GET /metrics` | nobody | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| A file that attacks FFmpeg | Only the formats MP4, MOV, MKV and WebM. No network for FFmpeg, no root, limits for time, memory and size |
| A playlist instead of a video, which points to files or addresses inside your network | The same list of formats, and only the protocol `file`. See [SSRF](../../08-security/07-ssrf/) |
| A small file with a gigantic picture or 100 hours | Width, height and length are checked in `probe`, before anything is decoded |
| `../../x.mp4` as a name | Names from people are never part of a key, a path or a command |
| A command made of text | FFmpeg gets a list of arguments, and never a line for the shell |
| Everybody can read the bucket | Both buckets are private. Uploads and media are kept apart |
| A shared link | Signed addresses that end. The signature is checked *before* the cache |
| Somebody guesses a coupon | A code belongs to one course and has a limit. The guide for instructors says: use a random part |
| Messages from somebody else in RabbitMQ | A user with a password for each part, no `guest` outside of your machine, and every message is checked like a request |
| The operator key | Compared as a hash in constant time. Every use is in the log |

## 15. Infrastructure

Docker Compose with PostgreSQL, Redis, RabbitMQ with its management plugin, SeaweedFS, nginx, two API containers, one light worker, one video worker, Prometheus and Grafana. Versions are in the [baseline](../BASELINE.md#1-versions). No cloud account is needed.

nginx plays two parts here: the load balancer for the API on port 8080, and the CDN on port 8081. In real life, the second one is a product that you rent.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01 | [Caching headers](../../01-http-fundamentals/14-caching-headers/), [Idempotency](../../01-http-fundamentals/16-idempotency/) |
| 04 | [Isolation and locking](../../04-databases/06-isolation-and-locking/) |
| 05 | [Caching strategies](../../05-caching/02-caching-strategies/), [Redis](../../05-caching/03-redis/), [CDNs](../../05-caching/07-cdn/) |
| 06 | [Message queues](../../06-backend-architecture/05-message-queues/), [Outbox and idempotent consumers](../../06-backend-architecture/08-outbox-and-idempotent-consumers/) |
| 07 | [Load shedding](../../07-performance-scalability/11-load-shedding/) |
| 09 | [Retries and dead letters](../../09-background-processing/04-retries-and-dead-letters/), [Long jobs](../../09-background-processing/05-long-jobs/), [Workflows](../../09-background-processing/08-workflows/), [Operating workers](../../09-background-processing/09-operating-workers/) |
| 10 | [Object storage](../../10-search-file-handling/02-object-storage/), [Direct and resumable uploads](../../10-search-file-handling/03-direct-and-resumable-uploads/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Node.js in the version of the [baseline](../BASELINE.md#1-versions), Docker with Compose, Git
- 5 GB of free memory for Docker, and 5 GB of disk
- NestJS: modules, guards, interceptors. If they are new to you, build [HireHub](../07-hirehub-nestjs/) first
- FFmpeg on your own machine is useful for trying things. No knowledge about video is needed: [hints.md](hints.md#video-in-ten-lines) has the ten lines that you need

## 18. Set up

1. Create an empty repository outside this course, for example `learnloop/`.
2. Copy [openapi.yaml](openapi.yaml) and [asyncapi.yaml](asyncapi.yaml) into it.
3. Follow [milestone M1](milestones.md#m1--a-foundation-that-can-hear-the-same-thing-twice). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL`, `REDIS_URL`, `RABBITMQ_URL` | The three systems | required, secret | Compose |
| `DB_POOL_MAX` | Connections per process | `10` | `10` |
| `JWT_SECRET` | At least 32 bytes | required, secret | Compose |
| `ACCESS_TOKEN_TTL_SECONDS` | Life of a token | `3600` | `3600` |
| `OPERATOR_KEY_SHA256` | SHA-256 of the key of the operators, in hex | required, secret | see [acceptance](acceptance/README.md#your-operator-key) |
| `S3_ENDPOINT`, `S3_PUBLIC_ENDPOINT` | The storage, as your containers see it, and as a browser sees it | required | `http://storage:8333`, `http://localhost:8333` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Keys for the storage | required, secret | Compose |
| `S3_BUCKET_UPLOADS`, `S3_BUCKET_MEDIA` | Two private buckets | required | Compose |
| `UPLOAD_PART_BYTES` | Size of a part. S3 wants at least 5 MiB | `16777216` | `5242880` |
| `MAX_VIDEO_BYTES` | Largest file | `5368709120` | `104857600` |
| `MAX_VIDEO_SECONDS` | Longest video | `14400` | `14400` |
| `PART_URL_TTL_SECONDS` | Life of an address for one part | `900` | `5` |
| `UPLOAD_TTL_SECONDS` | Then an open upload is over | `86400` | `20` |
| `RETRY_DELAYS_MS` | Waiting times between the attempts of a step | `10000,60000,300000,1800000,3600000` | `500,1000,2000` |
| `STEP_LEASE_MS` | After this time without a sign of life, a worker counts as dead | `60000` | `10000` |
| `CDN_URL` | Address of the CDN | required, `https` | `http://localhost:8081` |
| `PLAYBACK_SECRET` | Key for the signatures. At least 32 bytes | required, secret | Compose |
| `PLAYBACK_TTL_SECONDS` | Life of the addresses for the player | `14400` | `8` |
| `PROGRESS_FLUSH_MS` | Time between two flushes | `5000` | `2000` |
| `PROGRESS_BUFFER_MAX` | Pairs of learner and lesson that may wait in Redis | `100000` | `50` |
| `REFUND_SECONDS` | Time for cancelling | `1209600` | `20` |
| `CORS_ORIGINS` | Origins of the web app | required | `http://localhost:5173` |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait                          # everything, with two APIs and both workers
docker compose up --wait --scale worker-video=3   # more hands
npm test                                          # your own tests
npm run seed                                      # the amount of data from section 9
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8080 npx tsx --test "16-capstone/09-learnloop-nestjs/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables, and for running one milestone at a time.

## 20. When you are done

- You can kill a worker in front of others, and show on the board which step begins again, and which ones do not.
- You can delete all queues in RabbitMQ, and the open videos still get ready.
- You can show the cache hit of a second learner, and the `403` for the same file without a signature.
- You can explain what gets lost when Redis dies, in seconds.
- You can explain why nobody got the fifty-first coupon, and what it cost in milliseconds.

---

← [DeskFlow](../08-deskflow-nestjs/) · [Build it: milestones](milestones.md) →
