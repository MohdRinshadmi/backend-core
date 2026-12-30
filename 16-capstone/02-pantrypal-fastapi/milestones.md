# PantryPal — Build It Step by Step

> Eight milestones from an empty folder to a service you could run. Finish one before you start the next.

**How to use this page:** each milestone says what to build, in which order, and how you know that it works. It names the tools and the traps, not the code. If you are stuck for more than 30 minutes, look into [hints.md](hints.md).

| # | Milestone | Difficulty | About |
|---|-----------|------------|-------|
| [M1](#m1--foundation-and-recipe-api) | Foundation and recipe API | ●●○○ | 2–3 days |
| [M2](#m2--secure-image-uploads) | Secure image uploads | ●●●○ | 2 days |
| [M3](#m3--image-processing-pipeline) | Image processing pipeline | ●●●○ | 2 days |
| [M4](#m4--search-that-forgives) | Search that forgives | ●●●○ | 2 days |
| [M5](#m5--redis-caching) | Redis caching | ●●●● | 2 days |
| [M6](#m6--http-caching-and-compression) | HTTP caching and compression | ●●●○ | 1–2 days |
| [M7](#m7--safe-recipe-import) | Safe recipe import | ●●●● | 2 days |
| [M8](#m8--performance-and-operations) | Performance and operations | ●●●○ | 2–3 days |

The times are a rough guide for evenings and weekends.

**The order matters.** M5 comes after M4, because you should first know how fast the database is without help. M7 depends only on M1, so you can take it earlier if you like.

**For every milestone:** work on a short branch, write your own tests with the code, use Conventional Commits, and merge a small pull request when the checks pass. To check a milestone, run the named acceptance file from the root of the course repository:

```bash
BASE_URL=http://localhost:8000 npx tsx --test 16-capstone/02-pantrypal-fastapi/acceptance/<file>
```

### A folder layout that works

```text
pantrypal/
├── src/pantrypal/
│   ├── main.py            # creates the app: middleware, error handlers, routers
│   ├── worker.py          # second entry point: the image worker
│   ├── config.py  db.py  errors.py
│   ├── auth/              # each feature: router.py, schemas.py, service.py, models.py
│   ├── recipes/           # also etag.py
│   ├── images/            # sniff.py and process.py: pure functions on bytes
│   ├── search/
│   ├── cache/             # the only place that knows Redis
│   ├── importer/          # fetch.py: the only place that fetches foreign addresses
│   └── grocery/
├── migrations/            # Alembic
├── tests/
├── docs/adr/  docs/explain/  docs/perf/
├── nginx/  grafana/
├── compose.yaml  Dockerfile  pyproject.toml  uv.lock  openapi.yaml
```

**Rule of thumb:** three things are dangerous here: bytes from strangers, the cache, and foreign addresses. Give each exactly one module, and let nobody go around it.

---

## M1 — Foundation and recipe API

**Objective:** recipes that two people can edit without erasing each other's work.

**Topics:** [HTTP methods](../../01-http-fundamentals/03-http-methods/), [Status codes](../../01-http-fundamentals/05-status-codes/), [ETags](../../01-http-fundamentals/15-etags/), [Errors and validation](../../03-api-development/02-errors-and-validation/), [Pagination](../../03-api-development/03-pagination-and-filtering/), [Docker Compose](../../11-devops/03-docker-compose/)

### Steps

1. **Build the skeleton:** project, checks, settings, Compose, database, migrations, middleware, problem details, health endpoints and CI. The eleven steps are in [ClinicBook M1](../01-clinicbook-fastapi/milestones.md#m1--foundation-and-contracts). If you have built ClinicBook, copy yours. Change the body limit for JSON to 256 KB, and add SeaweedFS to Compose.
2. **Add accounts:** register, login, `/me`. Argon2id, a JWT that lives one hour, no refresh token.
3. **Create the recipe tables.** Quantities are `numeric`, and `version` starts at 1.
4. **Write the input models.** Forbid unknown fields, and refuse the character U+0000 in every text, because PostgreSQL cannot store it. Do this once, in a shared text type.
5. **Create and read recipes.** Put visibility into the query: public, or mine. Everything else is a `404`.
6. **Send an ETag** made from the version, such as `"v7"`. Not from a hash of the body, which costs time on every request.
7. **Add `PUT`,** which replaces everything, and **`PATCH`** with `application/merge-patch+json`. In a patch, "missing" and `null` are different things. Pydantic can tell you which fields were sent.
8. **Check and write in one statement:** `UPDATE … WHERE id = … AND version = …`. No row back means `412`. Comparing first and writing later loses changes.
9. **Add the lists** with filters, sorting and a signed cursor over `(created_at, id)`.
10. **Add the grocery list.** Store only which recipes were chosen and for how many servings. Calculate the items when somebody asks. Calculate with `Decimal`, and round once, at the end.

**Expected behaviour:** of 20 parallel changes with the same ETag, one gets `200` and 19 get `412`.

**Done when**

- [ ] `docker compose up --wait` works on a fresh clone
- [ ] 0.1 kg and 0.2 kg of butter are 0.3 kg
- [ ] A stranger gets the same answer for a private recipe as for one that never existed
- [ ] `foundation.test.ts` passes with `--test-name-pattern "M1"`, and `recipes.test.ts` passes

---

## M2 — Secure image uploads

**Objective:** take a file from a stranger without being harmed.

**Topics:** [Uploads](../../10-search-file-handling/01-uploads/), [Object storage](../../10-search-file-handling/02-object-storage/), [Content types](../../01-http-fundamentals/08-content-types/), [MIME types](../../01-http-fundamentals/09-mime-types/), [Dangerous input](../../08-security/09-dangerous-input/)

### Steps

1. **Try the simple way first:** a route with `UploadFile`. Send 1 GB without signing in, and watch your disk. Find out *when* your access check runs. Then you know why the next step is needed.
2. **Read the request as a stream.** Take the raw `Request`, check access first, and only then read. Feed the chunks into a multipart parser, and write the file into a temporary file.
3. **Count while you read.** Stop at 10 MiB, whatever `Content-Length` says. If it already announces too much, refuse at once.
4. **Allow exactly one part** with the name `file`. Everything else is a `422`.
5. **Detect the type** from the first bytes: JPEG, PNG or WebP. Ignore the name and the type that the client sent.
6. **Read width and height from the header** without decoding, and refuse more than 40 megapixels.
7. **Clean the name.** Keep the last part, without control characters and at most 255 characters. It is only for display.
8. **Store under your own key,** `incoming/{image_id}`, in a private bucket. Then save the image row and the job row in one transaction, and answer `202`.
9. **Think about a crash between storage and database.** The file is then an orphan in `incoming/`. A lifecycle rule deletes it after some days. The other order would be worse: a job without a file.
10. **Allow 10 images per recipe,** also for 12 parallel uploads. Lock the recipe's row while you count.
11. **Always delete the temporary file,** also when the client disappears in the middle.

**Expected behaviour:** a 12 KB file with 100 megapixels is refused in milliseconds.

**Done when**

- [ ] 20 parallel uploads of 10 MB do not make the API's memory grow by more than 100 MB
- [ ] After a broken connection there is no temporary file left
- [ ] No storage key contains anything that a user typed
- [ ] `uploads.test.ts` passes

---

## M3 — Image processing pipeline

**Objective:** small, upright, clean pictures, made by a worker that may crash.

**Topics:** [Image processing](../../10-search-file-handling/05-image-processing/), [Background jobs](../../09-background-processing/01-background-jobs/), [Database job queue](../../09-background-processing/02-database-job-queue/), [CDNs](../../05-caching/07-cdn/)

### Steps

1. **Write `process.py` as a pure function:** bytes in, four variants out. No storage and no database, so you can test it with files from your own phone.
2. **Keep this order:** open with only three allowed formats, check the pixels again, decode, turn by the EXIF orientation, convert to sRGB, shrink, encode. If you remove the metadata before turning, all portrait photos lie on their side.
3. **Look for metadata in the result,** in bytes, in your own test. Do not trust the library's default. It depends on format and version.
4. **Write `worker.py`:** claim one job with `FOR UPDATE SKIP LOCKED`, set a lease, commit, then work. [ClinicBook M8](../01-clinicbook-fastapi/milestones.md#m8--reminders-and-background-work) describes the pattern. The queue belongs in PostgreSQL and not in your Redis: a cache that evicts keys would evict jobs.
5. **Separate two kinds of errors.** A broken picture will not get better: `failed` with `unreadable`, no retry. If the storage is down, try again later, at most 3 times.
6. **Make the job repeatable.** The same image gives the same keys, so a second run only overwrites. Mark it as ready last, in one transaction with `version + 1` on the recipe.
7. **Limit the worker:** 512 MB of memory, one picture at a time, a time limit per picture, no ports.
8. **Name the variants for ever:** `variants/{image_id}/{settings}-{hash}.webp`. One URL never changes its content, so it can be `immutable` for a year.
9. **Add `/media/…`** to the API. It streams from the private bucket. Put nginx in front with `proxy_cache`, and let it report `X-Cache`.
10. **Delete in the background.** Deleting a recipe or an image removes the rows at once, and a job removes the files.
11. **Use FastAPI's `BackgroundTasks` once, for something you can lose,** such as warming the cache. Write an ADR about why pictures do not go there.

**Expected behaviour:** kill the worker while it works on a picture. The picture is still finished, a little later.

**Done when**

- [ ] A photo from your phone is upright, and `exiftool` finds no position in any variant
- [ ] A broken file does not hold up the next one
- [ ] The second request for a picture does not reach your API
- [ ] `image-pipeline.test.ts` passes

---

## M4 — Search that forgives

**Objective:** people find the recipe, also with typing errors, without a second system.

**Topics:** [How search works](../../10-search-file-handling/06-how-search-works/), [Search in your database](../../10-search-file-handling/07-database-search/), [Indexing](../../04-databases/03-indexing/), [Query plans](../../04-databases/04-query-plans/), [Injection](../../08-security/02-injection/)

### Steps

1. **Write a seed script** with a fixed random seed: 5,000 cooks and 100,000 recipes, with realistic words. Use a list of real ingredients and dishes, some more frequent than others. Insert in bulk.
2. **Measure `ILIKE '%word%'` first,** and save the plan in `docs/explain/`. This is what you compare with.
3. **Create your own text search configuration** in a migration: a copy of `english` that removes accents before it cuts word endings. Write the chain down in `docs/`.
4. **Add the generated `tsvector` column** with weights: title A, ingredients B, description C. Ingredients live in another table, and a generated column sees only its own row. So the service also writes `ingredients_text`, in the same transaction.
5. **Add a GIN index** and `GET /search` with `websearch_to_tsquery`. It accepts everything that users type.
6. **Sort by rank and ID,** and put both into the cursor. Bind the cursor to the query and the filters.
7. **Collect known words** in `search_words`, unstemmed and only from public recipes, in the transaction that saves the recipe. Add a trigram index.
8. **Correct typing errors** only if nothing was found: replace each unknown word by the most similar one, search again, and report `corrected_query`. If nothing is similar enough, return an empty page.
9. **Compare the plans** before and after, for a rare word, a frequent word, and a word with filters.

**Expected behaviour:** `cafe` finds "Café", `tomatoes` finds "tomato", and `spagetti` finds "spaghetti" with a note.

**Done when**

- [ ] The plan uses your GIN index, and `docs/explain/` shows before and after
- [ ] A word that exists only in a private recipe is never suggested
- [ ] Search p95 is under 100 ms at 50 req/s without a cache
- [ ] `search.test.ts` passes with `SEEDED=true`

---

## M5 — Redis caching

**Objective:** faster, and never wrong. The second part is the difficult one.

**Topics:** [Caching fundamentals](../../05-caching/01-caching-fundamentals/), [Strategies](../../05-caching/02-caching-strategies/), [Redis](../../05-caching/03-redis/), [Invalidation](../../05-caching/04-invalidation/), [Stampedes](../../05-caching/05-stampedes-and-hot-keys/), [Eviction](../../05-caching/06-eviction-policies/), [Memcached vs Redis](../../05-caching/08-memcached-vs-redis/)

### Steps

1. **Write the staleness table** from the [README](README.md#8-non-functional-requirements) into your ADR, and add what you cache and why. Do not cache the grocery list: one reader, and rarely read twice.
2. **Add metrics before the cache:** `cache_requests_total` with the labels `cache` (`recipe`, `search`) and `result` (`hit`, `miss`), and `cache_loads_total` with `cache` for each load from the database.
3. **Cache recipes** with cache-aside: look, load, store with a TTL of 5 min ± 10%. Store the author and the visibility with the recipe, and check access *after* reading the cache.
4. **Delete the key after the commit** of every change. Remember the changes that do not come from the API: the worker changes a recipe when a picture is ready.
5. **Reproduce the race** from the [README](README.md#a-reader-against-a-writer) in a test of your own. Then close it, so that a slow reader cannot store an old version. The hints have two ideas.
6. **Load only once.** Inside one process, let all requests for the same key wait for one load. If the load fails, everybody gets the error, and the next request tries again.
7. **Cache search pages** with a version number in the key. Each change to a public recipe raises the number, so all old pages become unreachable at once. The TTL is 60 s.
8. **Survive without Redis.** Short timeouts of about 50 ms, and on any error go to the database. `/readyz` does not ask Redis.
9. **Limit Redis** to 64 MB with `allkeys-lfu`. Read 100,000 different recipes with k6 and watch `evicted_keys` grow, while every answer stays correct.
10. **Write the ADR "Redis or Memcached".**

**Expected behaviour:** `docker compose stop redis` during a load test causes slower answers and no errors.

**Done when**

- [ ] 500 parallel requests for one uncached recipe load it once per process
- [ ] After a change, no request ever sees the old version, also in the race test
- [ ] The search cache reaches 80% hits in the workload of the [README](README.md#9-performance-targets)
- [ ] `caching.test.ts` passes ten times in a row

---

## M6 — HTTP caching and compression

**Objective:** the fastest answer is the one you do not send.

**Topics:** [Caching headers](../../01-http-fundamentals/14-caching-headers/), [ETags](../../01-http-fundamentals/15-etags/), [Compression](../../01-http-fundamentals/13-compression/), [Request headers](../../01-http-fundamentals/06-request-headers/)

### Steps

1. **Answer `304`** when `If-None-Match` contains the current ETag. Check access first: a stranger with the right ETag still gets `404`.
2. **Set `Cache-Control` for each kind of answer:**

   | Answer | Value |
   |--------|-------|
   | Public recipe, lists, search | `public, no-cache` (keep it, but ask every time) |
   | Private recipe, grocery list | `private, no-cache` |
   | Tokens, account, every error | `no-store` |
   | Picture | `public, max-age=31536000, immutable` |

3. **Support `HEAD`** for recipes. FastAPI does not add it by itself.
4. **Give the grocery list an ETag.** It has no version, because it depends on several recipes. Find something cheap that changes whenever the list changes.
5. **Compress JSON over 1 KB,** according to `Accept-Encoding`, also with `q=0`. Leave pictures alone.
6. **Send `Vary: Accept-Encoding`** always, also when you did not compress.
7. **Give compressed answers their own ETag,** such as `"v7-gzip"`, and accept both in `If-Match`. A strong ETag promises the exact same bytes.
8. **Think about BREACH:** do not compress answers that contain a secret together with text from the request. Write into the threat model where this could happen.

**Expected behaviour:** a browser that opens the same recipe again transfers only headers.

**Done when**

- [ ] You can explain the difference between `no-cache` and `no-store` without looking it up
- [ ] A `304` does not load the recipe's ingredients from the database
- [ ] `http-caching.test.ts` passes

---

## M7 — Safe recipe import

**Objective:** fetch an address that a stranger typed, without becoming their tool.

**Topics:** [SSRF](../../08-security/07-ssrf/), [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/), [Dangerous input](../../08-security/09-dangerous-input/)

### Steps

1. **Attack yourself first.** Write the simplest version, a single `httpx` call that follows redirects, and import `http://127.0.0.1:8000/metrics`. Then keep this version out of your repository.
2. **Write the address check as a pure function:** is this IP address public? Test it with a table: private, loopback, link-local, carrier NAT, IPv6, and IPv4 inside IPv6.
3. **Check the URL:** only `http` on 80 and `https` on 443, no user name.
4. **Resolve the name yourself,** check *all* addresses, and connect to exactly one that you checked. TLS must still verify the original host name. If the library looks the name up a second time, DNS can give another answer.
5. **Follow redirects yourself,** at most three, each with the complete check.
6. **Set a total time of 5 s** over all redirects and the whole body. The timeouts of `httpx` apply to single steps, so a server that sends one byte per second would never exceed them.
7. **Count the bytes after decompression,** and stop at 5 MB.
8. **Try again once,** and only after a failed connection or `502`, `503`, `504`. Not after a timeout.
9. **Read the recipe** from `application/ld+json`: a single object, a list, or `@graph`. `@type` can be a list, too. Everything in it is foreign input. Remove HTML, and send it through the same validation as your own `POST /recipes`.
10. **Give one answer** for all forbidden addresses. Log the resolved address and the user, not the answer to the client.
11. **Add the second layer:** in Compose, put the API into a network where Prometheus and Grafana are not reachable, and write into the threat model what an attacker could still reach.

**Expected behaviour:** `http://2130706433/` is refused, because for Linux it is 127.0.0.1.

**Done when**

- [ ] A unit test with a fake resolver shows that a second, different DNS answer changes nothing
- [ ] There is only one place in your code that can fetch foreign addresses
- [ ] `import-ssrf.test.ts` passes

---

## M8 — Performance and operations

**Objective:** you know what your service does, and where it breaks first.

**Topics:** [Dashboards](../../12-monitoring/06-dashboards/), [Metrics](../../12-monitoring/04-metrics-and-prometheus/), [Measuring performance](../../07-performance-scalability/01-measuring-performance/), [Docker images](../../11-devops/02-docker-images/)

### Steps

1. **Complete the metrics:** `http_requests_total` with `method`, `route` and `status` (`2xx`, `4xx`, …), `http_request_duration_seconds`, `image_jobs_total` by result, the time per picture, and the age of the oldest waiting job. No IDs in labels.
2. **Build the dashboard** from JSON in the repository: requests, errors, latency, hit ratio per cache, image queue. Each panel answers one question, and its title is that question.
3. **Write the k6 scripts** for all [performance targets](README.md#9-performance-targets), and save the results in `docs/perf/`.
4. **Find the first bottleneck** and write it down, also if you reach every target.
5. **Practise three failures:** stop Redis, stop the storage, kill the worker. For each, write down what users notice and what your dashboard shows.
6. **Shut down gracefully:** running uploads finish, and the worker finishes its picture or gives the job back.
7. **Finish the image:** multi-stage, non-root, read-only file system with one writable folder for temporary uploads, scanned with Trivy in CI. Pillow and its C libraries need updates more than anything else here.
8. **Write the threat model and the runbook:** "pictures stay in processing", "search is slow", "hit ratio has dropped".

**Expected behaviour:** somebody else finds the cause of a stopped worker on your dashboard within a minute.

**Done when**

- [ ] The numbers and the machine are in `docs/perf/`
- [ ] Somebody else can start and check the service with only your README
- [ ] The whole acceptance suite passes, including `foundation.test.ts` with `--test-name-pattern "M8"`
- [ ] You have graded yourself with [rubric.md](rubric.md)

---

← [Project brief](README.md) · [Hints](hints.md) →
