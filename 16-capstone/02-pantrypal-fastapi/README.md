# Project 02 — PantryPal

> A stranger sends you a 77-byte picture that claims to be 50,000 × 50,000 pixels. Your service says no, without unpacking it.

**Stack:** FastAPI, PostgreSQL, Redis, S3-compatible storage · **Level:** Intermediate · **Milestones:** 8

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | What to build, and why |
| [milestones.md](milestones.md) | **How to build it, step by step** |
| [openapi.yaml](openapi.yaml) | The API contract |
| [hints.md](hints.md) | Help when you are stuck |
| [rubric.md](rubric.md) | Grade your own work |
| [interview.md](interview.md) | Explain and defend the project |
| [acceptance/](acceptance/) | Tests to run against your finished service |

This folder holds only the brief. Create your own repository for the code.

---

## 1. What you build

PantryPal is the backend of a recipe app. Home cooks write down recipes, add photos, find them again although they mistype, import recipes from web pages, and get one grocery list for the week.

Storing recipes is easy. The hard parts are around it: files from strangers, pictures that need work after the upload, search that forgives, two layers of caches that must never lie, and a server that fetches addresses typed by users.

## 2. An evening in the kitchen

- Nadia photographs a soup and uploads the photo. The phone saved it lying on its side, and with the position of her kitchen. Everybody must see it upright, and nobody may see where she lives.
- Tom searches "spagetti" and still finds the spaghetti. He searches "cafe" and finds the "Café cake".
- Nadia corrects the salt from 5 tablespoons to 5 grams. The next person who opens the recipe must see the correction, although the old version is in three caches.
- Her husband edits the same recipe on his tablet at the same time. Neither may erase the other's change without noticing.
- Tom imports a recipe from a blog. Somebody else tries to "import" `http://169.254.169.254/`, the address where cloud servers get their access keys.
- A famous cook links to one recipe. Five hundred people open it in the same second.

## 3. Who uses it

| User | Can |
|------|-----|
| Visitor | Read and search public recipes |
| Cook | Write, change and delete their own recipes, public or private, upload photos, import from the web, keep a private grocery list |
| CDN | Fetch pictures and keep them for a year |

There are no roles here. A recipe has one author, and only the author changes it.

## 4. Real-world analogy

**A restaurant kitchen.**

Deliveries come in through the back door. Somebody looks into the box and does not trust the label (**checking uploads**). Vegetables are not washed while the guest waits at the table, but in the back (**worker**). Popular dishes stand prepared on the counter (**cache**). When the chef changes a recipe, the prepared plates have to go at once (**invalidation**). And if a guest says "please fetch me something from the office next door", the waiter checks whether that door is one that guests may send them through (**SSRF**).

## 5. Scope

- Accounts with a simple access token
- Recipes with `PUT`, `PATCH` and protection against lost updates
- Photo uploads, checked by content, processed by a worker, stored in object storage
- Pictures through a CDN (nginx plays this part)
- Full-text search with weights, accents and corrected typing errors
- Redis cache for recipes and search pages
- ETags, `Cache-Control` and compression
- Import from a web page, safe against SSRF
- A grocery list that adds up ingredients

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Refresh tokens, roles, login limits | You practise them in [ClinicBook](../01-clinicbook-fastapi/). Here a token lives one hour. Write this down as an accepted risk |
| `Idempotency-Key` | A recipe created twice is visible and easy to delete, so a retry does no lasting harm. ClinicBook and SplitEasy practise it |
| HEIC, GIF, SVG, video | More decoders, more attacks. DocDrop and LearnLoop go further |
| Converting units (cups to grams) | A project of its own |
| CORS | There is no browser app on another origin. It stays off |
| Comments, ratings, following | They are CRUD again |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | Public recipes are open to everybody. Private ones do not exist (`404`) for anybody except the author |
| F2 | `PUT` and `PATCH` need `If-Match`. Without it `428`, with an old ETag `412` |
| F3 | An upload is one JPEG, PNG or WebP with at most 10 MiB and 40 megapixels. The content decides, not the name |
| F4 | An upload answers `202` at once. A worker creates four variants: 200 and 800 pixels, each as WebP and JPEG |
| F5 | Variants stand upright, are never enlarged, and contain no metadata |
| F6 | A broken picture gets the status `failed`, and the next one is processed as usual |
| F7 | Search covers titles, ingredients and descriptions of public recipes. The title counts most. Accents, case and word endings do not matter |
| F8 | If a search finds nothing, unknown words are replaced by similar ones, and `corrected_query` says so |
| F9 | After the answer to a change, every later read and search shows it |
| F10 | Import reads a schema.org recipe from a public web page and creates a private recipe |
| F11 | The grocery list adds up equal ingredients exactly and follows changes of the recipes |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- The memory of the API does not grow with the size or number of uploads.
- Redis is only a cache. If it is down, everything still works, only slower.
- A crash at any moment leaves no recipe that points at a missing picture, and no upload that is never processed.
- The worker has a memory limit and no way to take the API down.

**How old may an answer be?** Decide this before you cache anything:

| Data | Normal | After a crash at the worst moment |
|------|--------|-----------------------------------|
| Recipe | Not at all | 5 min (TTL) |
| Search page | Not at all | 60 s (TTL) |
| Picture | A URL never changes its content | |
| Grocery list | Is not cached on the server | |

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| Search without the cache | p95 under 100 ms at 50 req/s | k6, 5 min, `CACHE_ENABLED=false` |
| Search cache | At least 80% hits | k6: 200 req/s, 1,000 different queries with a Zipf distribution (s = 1.1), one recipe changed every 30 s |
| Recipe from the cache | p95 under 30 ms at 300 req/s | k6, 5 min |
| 500 requests for one uncached recipe | One database load per process | `caching.test.ts` and `cache_loads_total` |
| Photo of 12 megapixels | Ready within 10 s | From upload to `ready`, with an empty queue |
| 20 uploads of 10 MB at once | API memory grows by less than 100 MB | `docker stats` |
| Import of a hanging page | Answer within 6 s | `import-ssrf.test.ts` |
| Seed data | 100,000 recipes from 5,000 cooks | Count query |

## 10. Architecture

```mermaid
flowchart LR
  client([App or browser]) -->|JSON| api[API<br/>2 processes]
  client -->|pictures| cdn[nginx cache<br/>stands in for a CDN]
  cdn -->|/media| api
  api --> pg[(PostgreSQL<br/>data, search, job queue)]
  api --> redis[(Redis<br/>cache only)]
  api --> s3[(Object storage<br/>private bucket)]
  api -->|import, public addresses only| web([Recipe pages])
  worker[Image worker] --> pg
  worker --> s3
  prom[Prometheus] --> api
  prom --> worker
```

The bucket is private. Only the API and the worker know its keys. The CDN asks the API, and because of the long `Cache-Control` it asks only once per picture.

## 11. Data model

```mermaid
erDiagram
  USERS ||--o{ RECIPES : writes
  RECIPES ||--|{ INGREDIENTS : needs
  RECIPES ||--o{ IMAGES : shows
  IMAGES ||--o| IMAGE_JOBS : "is processed by"
  USERS ||--o{ GROCERY_RECIPES : plans
  RECIPES ||--o{ GROCERY_RECIPES : "is planned in"
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `users` | `email`, `password_hash`, `display_name` | Email is unique regardless of case |
| `recipes` | `author_id`, `title`, `description`, `tags`, `visibility`, `version`, `ingredients_text`, `search` | `version` grows with each change. `search` is a generated `tsvector` |
| `ingredients` | `recipe_id`, `position`, `name`, `quantity`, `unit` | `quantity` is `numeric`, never a float |
| `images` | `recipe_id`, `status`, `failure_code`, `original_name`, `width`, `height` | At most 10 per recipe that have not failed |
| `image_jobs` | `image_id`, `state`, `attempts`, `lease_until` | One job per image |
| `search_words` | `word` | Unique. Only words from public recipes |
| `grocery_recipes` | `user_id`, `recipe_id`, `servings` | `(user_id, recipe_id)` is unique |

Pictures are not in the database. The object storage has three areas:

| Prefix | Content | Kept |
|--------|---------|------|
| `incoming/` | Uploads that are not processed yet | A lifecycle rule deletes them after some days |
| `originals/` | The unchanged file, never public | As long as the image |
| `variants/` | What the CDN may fetch | As long as the image |

## 12. Important sequences

### From the upload to the picture

```mermaid
sequenceDiagram
  participant N as Nadia's app
  participant API
  participant S as Object storage
  participant DB as PostgreSQL
  participant W as Worker
  N->>API: POST /recipes/42/images
  API->>API: check access, count bytes, read the header
  API->>S: put incoming/…
  API->>DB: image and job in one transaction
  API-->>N: 202, Location
  W->>DB: claim the job, set a lease
  W->>S: get incoming/…
  W->>W: turn, shrink, encode again
  W->>S: put original and 4 variants
  W->>DB: ready, version + 1, job done
  N->>API: GET the Location
  API-->>N: ready, 4 URLs
```

### A reader against a writer

```mermaid
sequenceDiagram
  participant R as Reader
  participant C as Redis
  participant DB as PostgreSQL
  participant W as Writer
  R->>C: get recipe 42: miss
  R->>DB: read version 7
  W->>DB: save version 8, COMMIT
  W->>C: delete recipe 42
  R->>C: store version 7
  Note over C: Wrong until the TTL ends.<br/>Your design must prevent this last step.
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/register`, `POST /auth/login`, `GET /me` | see F1 | Accounts |
| `GET /recipes`, `GET /me/recipes` | everybody, signed in | Lists with filters and pages |
| `POST /recipes` | signed in | Create |
| `GET`, `HEAD /recipes/{id}` | everybody, private: author | Read, with ETag |
| `PUT`, `PATCH`, `DELETE /recipes/{id}` | author | Change, with `If-Match` |
| `POST /recipes/import` | signed in | Import from a web page |
| `POST /recipes/{id}/images` | author | Upload, answers `202` |
| `GET`, `DELETE /recipes/{id}/images/{image_id}` | author | Status, remove |
| `GET /media/{image_id}/{file_name}` | CDN | The bytes of a variant |
| `GET /search` | everybody | Search |
| `GET /grocery-list`, `PUT`, `DELETE /grocery-list/recipes/{id}` | signed in | Grocery list |
| `GET /healthz`, `/readyz`, `/version`, `/metrics` | operations | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| The server fetches internal addresses (SSRF) | Check the resolved address, connect to exactly that one, check again after each redirect. One and the same answer for everything forbidden |
| Decompression bombs | Read the size from the header first. The worker has a memory and time limit |
| HTML or scripts disguised as a picture | Detect the type from the content, encode everything again, `nosniff`, a separate origin for pictures |
| Position and device in photos | No metadata in any variant. The original is never public |
| File names such as `../../etc/passwd` | Storage keys come from your own IDs. The name is only text |
| Reading private recipes through a cache, a `304` or a suggestion | Check access before you look at the ETag. Shared caches get only public data. No words from private recipes |
| Filling the storage or the memory | 10 MiB counted while reading, 10 images per recipe, access checked before the body is read |
| Search input as SQL or query syntax | Bound parameters, and `websearch_to_tsquery` |

Anybody who knows the URL of a picture can open it, also for a private recipe. The URL contains a random ID, so nobody can guess it. This is a trade-off for your threat model.

## 15. Infrastructure

Docker Compose with PostgreSQL, Redis, SeaweedFS, nginx, Prometheus and Grafana. Versions are in the [baseline](../BASELINE.md#1-versions). No cloud account is needed. Use only the S3 API, so that you can change the storage later.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01 | [HTTP methods](../../01-http-fundamentals/03-http-methods/), [Content types](../../01-http-fundamentals/08-content-types/), [MIME types](../../01-http-fundamentals/09-mime-types/), [Compression](../../01-http-fundamentals/13-compression/), [Caching headers](../../01-http-fundamentals/14-caching-headers/), [ETags](../../01-http-fundamentals/15-etags/) |
| 04 | [Indexing](../../04-databases/03-indexing/), [Query plans](../../04-databases/04-query-plans/) |
| 05 | [Fundamentals](../../05-caching/01-caching-fundamentals/), [Strategies](../../05-caching/02-caching-strategies/), [Redis](../../05-caching/03-redis/), [Invalidation](../../05-caching/04-invalidation/), [Stampedes](../../05-caching/05-stampedes-and-hot-keys/), [Eviction](../../05-caching/06-eviction-policies/), [CDNs](../../05-caching/07-cdn/), [Memcached vs Redis](../../05-caching/08-memcached-vs-redis/) |
| 07, 08 | [Timeouts and retries](../../07-performance-scalability/09-timeouts-and-retries/), [Injection](../../08-security/02-injection/), [SSRF](../../08-security/07-ssrf/), [Dangerous input](../../08-security/09-dangerous-input/) |
| 09 | [Background jobs](../../09-background-processing/01-background-jobs/), [Database job queue](../../09-background-processing/02-database-job-queue/) |
| 10 | [Uploads](../../10-search-file-handling/01-uploads/), [Object storage](../../10-search-file-handling/02-object-storage/), [Image processing](../../10-search-file-handling/05-image-processing/), [How search works](../../10-search-file-handling/06-how-search-works/), [Search in your database](../../10-search-file-handling/07-database-search/) |
| 11, 12 | [Docker Compose](../../11-devops/03-docker-compose/), [Dashboards](../../12-monitoring/06-dashboards/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Python 3.13 or newer, [uv](https://docs.astral.sh/uv/), Docker with Compose, Git
- Node 22.18 or newer, only to run the acceptance tests
- FastAPI, `async`/`await` and SQL. [ClinicBook](../01-clinicbook-fastapi/) first is a good idea, but not required

## 18. Set up

1. Create an empty repository outside this course, for example `pantrypal/`.
2. Copy [openapi.yaml](openapi.yaml) into it. It is your contract.
3. Follow [milestone M1](milestones.md#m1--foundation-and-recipe-api). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL` | PostgreSQL | required, secret | Compose |
| `DB_POOL_MAX` | Connections per process | `10` | `10` |
| `REDIS_URL` | Redis | required | Compose |
| `CACHE_ENABLED` | `false` turns the Redis cache off, for measuring | `true` | `true` |
| `JWT_SIGNING_KEY` | Key for access tokens | required, secret | any test key |
| `S3_ENDPOINT_URL`, `S3_BUCKET` | Object storage | required | SeaweedFS |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Its keys | required, secret | Compose |
| `IMAGE_BASE_URL` | Start of all picture URLs, the CDN | required | `http://localhost:8081` |
| `IMPORT_PRIVATE_ALLOWLIST` | Exact `host:port` pairs that imports may reach although they are private | empty | `127.0.0.1:18099`, see [acceptance/README.md](acceptance/README.md) |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

`IMPORT_PRIVATE_ALLOWLIST` is an ordinary setting, for example for a wiki inside your company. It is the only reason why the tests can use a web server on your own machine.

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait          # everything, including the image worker and nginx
uv run pytest                     # your own tests
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8000 npx tsx --test "16-capstone/02-pantrypal-fastapi/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables and for running one milestone at a time.

## 20. When you are done

- You can upload any file from the internet to your service without fear, and say why.
- A changed recipe is never shown in its old version, and you can explain the race you had to close.
- You can switch Redis off during a load test, and nobody gets an error.
- You have `EXPLAIN` output, a measured hit ratio and two or three ADRs that you can show in an interview.

---

← [ClinicBook](../01-clinicbook-fastapi/) · [Build it: milestones](milestones.md) →
