# LearnLoop — Acceptance Tests

> These tests call your running service from outside. They do not know or care that it is written with NestJS.

## Run them

Start your service with its workers, then run from the root of the course repository. One `npm install` there is enough, with Node 22.18 or newer. The tests bring their own videos and need no FFmpeg.

```bash
# everything, about ten minutes with one video worker
BASE_URL=http://localhost:8080 npx tsx --test "16-capstone/09-learnloop-nestjs/acceptance/*.test.ts"

# one milestone
BASE_URL=http://localhost:8080 npx tsx --test 16-capstone/09-learnloop-nestjs/acceptance/coupons.test.ts
```

In PowerShell, set the variables first: `$env:BASE_URL = "http://localhost:8080"`.

If you have two instances, `BASE_URL` points directly to one of them, and not to nginx. The tests for metrics read the numbers of one instance.

If your worker is slow, run the files one after the other with `--test-concurrency=1`. Otherwise, the long video of one file makes the others wait.

## Which file for which milestone

| File | Milestone | Checks |
|------|-----------|--------|
| [foundation.test.ts](foundation.test.ts) | M1, M2, M3, M8 | Health, accounts, errors, validation, idempotency, drafts, catalog, logs, metrics |
| [video-upload.test.ts](video-upload.test.ts) | M2 | Parts, signatures, a storage that is asked, cancelled and forgotten uploads |
| [processing.test.ts](processing.test.ts) | M3 | Order of the steps, five bad files, replacing a video, repeated and early messages |
| [worker-failures.test.ts](worker-failures.test.ts) | M4 | Dead letters, percent, a killed worker, a deployment, a storage that is away |
| [playback.test.ts](playback.test.ts) | M5 | Rights, playlists, cache, ranges, CORS, signatures |
| [progress.test.ts](progress.test.ts) | M6 | Merging, order, races, few writes, load shedding, a Redis that is away |
| [coupons.test.ts](coupons.test.ts) | M7 | 200 people for 50 coupons, double clicks, cancelling, prices |

`foundation.test.ts` has tests from several milestones, and each one is named after the milestone from which it can pass. Run one with `--test-name-pattern "M1"`, or leave one out with `--test-skip-pattern "M8"`.

## The videos

| File | Content | Made with |
|------|---------|-----------|
| [videos/sample.mp4](videos/sample.mp4) | 12 s, 1280×720, with sound | `ffmpeg -f lavfi -i testsrc=size=1280x720:rate=10:duration=12 -f lavfi -i sine=frequency=440:duration=12 …` |
| [videos/silent.mp4](videos/silent.mp4) | 4 s, 320×180, without sound | `ffmpeg -f lavfi -i testsrc=size=320x180:rate=10:duration=4 …` |
| [videos/long.mp4](videos/long.mp4) | 5 min, 1280×720, 7,500 pictures in 0.4 MB | `ffmpeg -f lavfi -i smptebars=size=1280x720:rate=25:duration=20 …`, 15 times in a row |

Each upload is a new file: the tests add a random `free` box at the end, which every player ignores.

## Your operator key

The tests send `only-for-acceptance-tests`, unless you set `OPERATOR_KEY`. For this key, your *test* service needs:

```text
OPERATOR_KEY_SHA256=77b235cabd886ab97aa904950335ccf807b2d294c7d2365e933be4fc23ce9524
```

Everybody can read this key here. Never use it anywhere else.

## Your RabbitMQ

From M3 on, the tests put messages of their own into the exchange `learnloop.video`, with the management API. They need the names from [asyncapi.yaml](../asyncapi.yaml) and a user who may publish there. The user `guest` works only from the same machine, so your Compose file probably has another one.

## Variables for the tests

| Variable | Default | Needed for |
|----------|---------|------------|
| `BASE_URL` | `http://localhost:8080` | everything |
| `OPERATOR_KEY` | `only-for-acceptance-tests` | processing, worker-failures |
| `RABBITMQ_API_URL` | `http://localhost:15672` | processing, worker-failures |
| `RABBITMQ_API_USER`, `RABBITMQ_API_PASSWORD` | `guest`, `guest` | the same |
| `WEB_ORIGIN` | `http://localhost:5173` | playback. One of your `CORS_ORIGINS` |
| `UPLOAD_PART_BYTES`, `MAX_VIDEO_BYTES`, `PART_URL_TTL_SECONDS`, `UPLOAD_TTL_SECONDS`, `PLAYBACK_TTL_SECONDS`, `REFUND_SECONDS`, `PROGRESS_FLUSH_MS`, `PROGRESS_BUFFER_MAX` | the values for tests from the [README](../README.md#18-set-up) | The same values as for the service |
| `METRICS_URL` | `BASE_URL/metrics` | foundation, progress |
| `WORKER_METRICS_URL` | not set | The metrics of the light worker, for example `http://localhost:9101/metrics` |
| `LOGS_CMD` | not set | Tokens in logs, for example `docker compose -f ../learnloop/compose.yaml logs --since 1m api1` |
| `APP_START_CMD` | not set | Configuration check, for example `node ../learnloop/dist/main.js` |
| `WORKER_KILL_CMD` | not set | For example `docker compose -f ../learnloop/compose.yaml kill worker-video` |
| `WORKER_STOP_CMD` | not set | For example `docker compose -f ../learnloop/compose.yaml stop -t 30 worker-video` |
| `WORKER_START_CMD` | not set | For example `docker compose -f ../learnloop/compose.yaml up -d worker-video` |
| `STORAGE_STOP_CMD`, `STORAGE_START_CMD` | not set | The same with `stop storage` and `up -d --wait storage` |
| `REDIS_STOP_CMD`, `REDIS_START_CMD` | not set | The same with `stop redis` and `up -d --wait redis` |

Without an optional variable, its test is reported as **skipped**, with the reason. Skipped is not passed.

Run the tests with commands on their own, because they stop something that the other files need:

```bash
export WORKER_KILL_CMD="docker compose -f ../learnloop/compose.yaml kill worker-video"
export WORKER_START_CMD="docker compose -f ../learnloop/compose.yaml up -d worker-video"
npx tsx --test --test-name-pattern "is killed" 16-capstone/09-learnloop-nestjs/acceptance/worker-failures.test.ts
```

The storage must keep its files when it stops. Give it a volume.

## What the tests cannot see

| Requirement | Check it yourself |
|---|---|
| Memory of the API during a large upload | `docker stats` with a file of 2 GB |
| A RabbitMQ that lost everything | Delete the queues while a video is in work, and restart RabbitMQ |
| The late result of a worker that was asleep | `docker pause` for longer than `STEP_LEASE_MS` |
| A message that kills the worker | Your own test with a step that calls `process.exit` |
| Three renditions at the same time | `--scale worker-video=3`, and the times in `GET /videos/{video_id}` |
| FFmpeg without network and rights | `docker inspect`, and a file that tries it |
| Whether the video looks good | Your eyes, and the demo page of `hls.js` |
| Seconds that get lost when Redis dies | `docker kill redis` during a load, then compare |
| Locks and waiting time for the coupon | `pg_stat_activity` during the rush |

## What answers must look like

The exact fields are in [openapi.yaml](../openapi.yaml). Errors, pagination and idempotency follow [BASELINE, section 2](../../BASELINE.md#2-shared-api-conventions).

Every test creates its own people and courses, so you can run the suite again and again against the same database. It leaves data behind, in your database and in the storage.

---

← [Project brief](../README.md) · [Milestones](../milestones.md) →
