# Project 05 — DocDrop

> A file is just bytes, until it has two gigabytes, the train enters a tunnel, and the content was made by somebody who does not like you.

**Stack:** Express 5, TypeScript, PostgreSQL, Redis, S3-compatible storage · **Level:** Intermediate · **Milestones:** 8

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

DocDrop stores files for families and small teams. People upload large files from bad connections, sort them into folders, share folders with others, and send links to people without an account.

Saving a file is easy. This project is about everything around it: files that are larger than your memory, uploads that break, space that is limited, rights that are inherited, and content that attacks you.

## 2. A day with DocDrop

- Aunt Rosa uploads a 900 MB wedding film from a train. The connection breaks eleven times.
- A father has 100 MB left, and his phone uploads twenty photos at once.
- A lawyer sends a contract with a link that works once. The mail scanner of the receiver opens every link before the receiver does.
- A team removes a colleague from a folder. Five minutes later, the colleague still has the folder open in a browser.
- Somebody uploads `invoice.pdf`, which is really a web page with a script.
- Somebody uploads a ZIP file with 48 KB that becomes 50 MB, and says inside that it has only 1,000 bytes.
- You deploy at noon, while 30 uploads are running.

## 3. Who uses it

| User | Signs in with | Can |
|------|---------------|-----|
| Owner | Email and password | Everything in their own folders, give roles, create links |
| Editor | Email and password | Upload, rename, move and delete in a shared folder |
| Viewer | Email and password | See and download in a shared folder |
| Anybody with a link | The secret link | Download one file |

## 4. Real-world analogy

**A self-storage building.**

You rent a room of a fixed size (**quota**). If you announce a sofa, the space is reserved before the lorry arrives (**reservation**). The lorry drives straight to the storage hall and not through the office (**direct upload**). If it breaks down, it brings the rest tomorrow (**resumable**).

You can give a friend a key for one room, and it opens all cupboards in it (**inherited roles**). You can also give somebody a voucher: "one collection, until Friday", with a stamp that nobody can copy (**signed link**). And before a box goes to its shelf, somebody looks into it, in a separate room with thick walls (**safe processing**).

## 5. Scope

- Accounts, folders, files
- Uploads in parts, directly to the object storage
- Uploads that continue after a break, through your API, with the open protocol tus
- A quota that is right under parallel requests
- Downloads as a stream, with ranges, from their own origin
- Folder sharing with roles that are inherited
- Links with an end date and a number of uses
- Checking of type, pictures and archives, and thumbnails, in a separate worker

## 6. Not in scope

| Left out | Why |
|----------|-----|
| Refresh tokens, email confirmation | Practised in [ClinicBook](../01-clinicbook-fastapi/) |
| Rate limits | Practised in [ParcelTrack](../04-parceltrack-express/). In production, login and `POST /s/{token}` need them |
| Trash, versions, search | More tables, but no new problem |
| Virus scanning | Needs a scanner with daily updates. Your worker is the right place for it. Write it into your threat model |
| Encryption in the browser | Then you could not check any content. A good topic for an ADR |
| A web page | The API is enough. The page behind a share link is the only HTML |

## 7. Functional requirements

| # | Requirement |
|---|-------------|
| F1 | A person has one root folder and up to 20 levels below it. A folder can never lie inside itself |
| F2 | A client uploads large files in parts, straight to the storage, and can see later which parts are missing |
| F3 | A client can continue an upload at the byte where it stopped. A break costs at most one part |
| F4 | Finishing an upload twice gives one file |
| F5 | Used and reserved space together never exceed the quota. Each byte is freed exactly once |
| F6 | Forgotten uploads end by themselves and free their space |
| F7 | Downloads can continue, jump, and never mix two versions |
| F8 | A role on a folder is valid for everything below it. Taking it away is valid from the next request |
| F9 | A link can end by time, by number of uses, or by hand. Looking at it does not use it |
| F10 | The type of a file comes from its content. Files that pretend to be something else are rejected |
| F11 | Pictures get a thumbnail. Archives are counted |
| F12 | A hostile file can stop its own processing, and nothing else |

## 8. Non-functional requirements

Everything in the [baseline](../BASELINE.md), and:

- Two API instances behind a load balancer. An upload that started on one continues on the other.
- Memory does not depend on the size of the files.
- If the storage or Redis is down, folders, lists and sharing still work.
- No row in the database without its file. A file without a row may exist for a short time, and is cleaned up.

## 9. Performance targets

Measured as described in [BASELINE, section 12](../BASELINE.md#12-measuring-performance-targets): 4 vCPU, 8 GB, seeded data.

| Requirement | Target | Measurement |
|---|---|---|
| Announce an upload | p95 under 100 ms at 100 req/s | k6, 5 min |
| Addresses for 100 parts | p95 under 100 ms | k6 |
| Upload of 1 GiB through the API | Memory of the API under 256 MB | `resumable.test.ts` with `LARGE=true` |
| Download of 1 GiB | Memory of the API under 256 MB | `downloads.test.ts` with `LARGE=true` |
| 50 downloads of 100 MB at once | First byte p95 under 300 ms | k6 |
| Check of a role, 10 folders deep | p95 under 10 ms at 200 req/s | k6 against `GET /files/{file_id}` |
| 8 uploads of 40 MB at once | Event-loop lag p99 under 50 ms, in API and worker | `file-safety.test.ts` with `LARGE=true` |
| Photo of 10 MB until the thumbnail is there | p95 under 5 s | Metric in the worker |
| Seed data | 100 people, 20,000 folders, 200,000 files (rows without content) | Count query |

## 10. Architecture

```mermaid
flowchart LR
  web([Web app or phone]) --> lb[nginx]
  lb --> api[API<br/>two instances]
  web -->|parts, signed addresses| s3[(Object storage<br/>private bucket)]
  api -->|tus: stream in| s3
  s3 -->|stream out| dl[Download origin<br/>own port and host]
  dl --> web
  guest([Person with a link]) --> lb
  api --> pg[(PostgreSQL<br/>folders, roles, quotas)]
  api --> redis[(Redis<br/>queue)]
  redis --> worker[Worker<br/>with a thread pool]
  worker --> s3
  worker --> pg
```

There are two ways in. Parts go directly to the storage and cost your API nothing. tus goes through your API, works with every client, and continues at any byte. The download origin runs in the same process as the API, but on its own port with its own Express app.

## 11. Data model

```mermaid
erDiagram
  USERS ||--|{ FOLDERS : owns
  FOLDERS ||--o{ FOLDERS : contains
  FOLDERS ||--o{ GRANTS : "is shared by"
  USERS ||--o{ GRANTS : receives
  FOLDERS ||--o{ FILES : contains
  USERS ||--o{ UPLOADS : starts
  UPLOADS |o--o| FILES : becomes
  FILES ||--o{ SHARE_LINKS : has
```

| Table | Important columns | What the database must guarantee |
|-------|-------------------|----------------------------------|
| `users` | `email`, `password_hash`, `quota_bytes`, `used_bytes`, `reserved_bytes` | Email is unique without regard to case. No counter is negative |
| `folders` | `owner_id`, `parent_id`, `name` | One folder without a parent for each owner |
| `grants` | `folder_id`, `user_id`, `role` | `(folder_id, user_id)` is unique |
| `uploads` | `protocol`, `status`, `size`, `storage_key`, `storage_upload_id`, `received_bytes`, `expires_at` | |
| `files` | `folder_id`, `owner_id`, `upload_id`, `storage_key`, `size`, `sha256`, `media_type`, `status`, `rejection_code` | `upload_id` is unique, so an upload becomes at most one file |
| `share_links` | `file_id`, `expires_at`, `max_uses`, `uses`, `revoked_at` | `uses` is never larger than `max_uses`. There is no column for the link itself |
| `idempotency_keys` | `user_id`, `key`, `fingerprint`, `response` | `(user_id, key)` is unique |
| `object_deletions` | `storage_key`, `created_at` | Written in the same transaction that deletes the row |

## 12. Important sequences

### Upload in parts

```mermaid
sequenceDiagram
  participant C as Client
  participant A as API
  participant DB as PostgreSQL
  participant S as Storage
  participant W as Worker
  C->>A: POST /uploads (name, size)
  A->>DB: reserve space, upload "uploading"
  A->>S: CreateMultipartUpload
  C->>A: POST /uploads/7/part-urls
  A-->>C: signed addresses
  C->>S: PUT part 1, 2, 3 (parallel)
  C->>A: POST /uploads/7/complete
  A->>S: which parts are there? Put them together
  A->>DB: reserved to used, file "processing"
  A-->>C: 202, Location: /files/9
  W->>S: read the content
  W->>DB: "ready" or "rejected"
```

### A break with tus

```mermaid
sequenceDiagram
  participant C as Client
  participant A as API
  participant S as Storage
  C->>A: PATCH /tus/8, offset 0
  A->>S: part 1 (5 MiB)
  Note over C,A: the connection breaks after 8 MiB
  A->>S: keep the last 3 MiB as well
  C->>A: HEAD /tus/8
  A-->>C: Upload-Offset: 8388608
  C->>A: PATCH /tus/8, offset 8388608
  A-->>C: 204
```

### A file

```mermaid
stateDiagram-v2
  [*] --> processing: upload finished
  processing --> ready: all checks passed
  processing --> rejected: a check failed
  ready --> [*]: deleted
  rejected --> [*]: deleted
```

## 13. API overview

The full contract is in [openapi.yaml](openapi.yaml).

| Method and path | Who | Purpose |
|---|---|---|
| `POST /auth/register`, `/auth/login`, `GET /me`, `/me/storage` | everybody, own account | Accounts and space |
| `GET`, `POST /folders`, `GET`, `PATCH`, `DELETE /folders/{id}` | by role | The tree |
| `GET /shared-folders`, `/folders/{id}/grants` | person, owner | Sharing |
| `GET /files`, `GET`, `PATCH`, `DELETE /files/{id}`, `/thumbnail`, `/download-url` | by role | Files |
| `POST /uploads`, `/{id}/part-urls`, `/{id}/complete`, `GET`, `DELETE /{id}` | editor | Upload in parts |
| `OPTIONS`, `POST /tus`, `HEAD`, `PATCH`, `DELETE /tus/{id}` | editor | Upload that continues |
| `/files/{id}/share-links`, `DELETE /share-links/{id}` | owner | Create and revoke links |
| `GET`, `POST /s/{token}` | everybody with the link | Look, and use |
| `GET /d/{token}` on the download origin | everybody with the address | The content |
| `GET /healthz`, `/readyz`, `/version`, `/metrics` | none | Run it |

## 14. Security requirements

| Threat | Requirement |
|--------|-------------|
| A script in an uploaded HTML or SVG file | Own origin, `attachment`, detected type, `nosniff`, `Content-Security-Policy: sandbox` |
| A script in a file name | Escaped in HTML and in headers. Control characters and direction characters are refused |
| A picture or archive that explodes | Limits on pixels, unpacked size, ratio and entries, counted while unpacking |
| A bug in a parser | Parsers run only in the worker, in threads that can be stopped, in a container without internet access |
| A guessed or changed link | HMAC-SHA256 with an end date, compared in constant time, separate purposes for share links and download addresses |
| A link that a robot opens | `GET` changes nothing. Only `POST` uses it |
| Reading or filling foreign folders | One function decides about roles. Others get `404` |
| More bytes than announced | The size of each part is signed, and the service asks the storage before it finishes |
| Keys of the storage in the browser | The browser gets only addresses for one part of one object, for a short time |
| Secrets in logs | No tokens and no signed addresses, also not in the logs of nginx |

## 15. Infrastructure

Docker Compose with PostgreSQL, Redis, SeaweedFS, nginx, two API containers, one worker, Prometheus and Grafana. Versions are in the [baseline](../BASELINE.md#1-versions). No cloud account is needed. Use only the S3 API, so that you can change the storage later.

## 16. Topics you will use

| Module | Topics |
|--------|--------|
| 01 | [Content types](../../01-http-fundamentals/08-content-types/), [MIME types](../../01-http-fundamentals/09-mime-types/), [Safe methods](../../01-http-fundamentals/17-safe-methods/) |
| 02 | [Access control models](../../02-authentication-authorization/11-access-control-models/) |
| 04 | [Isolation and locking](../../04-databases/06-isolation-and-locking/) |
| 07 | [Event loop](../../07-performance-scalability/02-event-loop/), [Worker threads](../../07-performance-scalability/03-workers-and-cluster/), [Memory and streams](../../07-performance-scalability/04-memory-and-streams/) |
| 08 | [Threat modeling](../../08-security/01-threat-modeling/), [XSS](../../08-security/03-xss/), [Dangerous input](../../08-security/09-dangerous-input/), [Encryption](../../08-security/10-encryption-and-tls/) |
| 09 | [Background jobs](../../09-background-processing/01-background-jobs/) |
| 10 | [Object storage](../../10-search-file-handling/02-object-storage/), [Direct and resumable uploads](../../10-search-file-handling/03-direct-and-resumable-uploads/), [Downloads](../../10-search-file-handling/04-downloads/) |

The complete list with evidence is in [COVERAGE.md](../COVERAGE.md).

## 17. Prerequisites

- Node.js in the version of the [baseline](../BASELINE.md#1-versions), Docker with Compose, Git
- TypeScript, `async`/`await`, and what backpressure means
- SQL transactions and recursive queries (`WITH RECURSIVE`)
- 5 GB of free disk space for the tests with large files

## 18. Set up

1. Create an empty repository outside this course, for example `docdrop/`.
2. Copy [openapi.yaml](openapi.yaml) into it.
3. Follow [milestone M1](milestones.md#m1--foundation). It ends with a service that starts with one command.

Use these variable names, because the acceptance tests rely on them:

| Variable | Meaning | Production | For the acceptance tests |
|---|---|---|---|
| `DATABASE_URL`, `REDIS_URL` | PostgreSQL and Redis | required, secret | Compose |
| `DB_POOL_MAX` | Connections per process | `10` | `10` |
| `JWT_SIGNING_KEY` | Signs access tokens | required, secret | any test key |
| `LINK_SIGNING_KEY` | Signs share links and download addresses | required, secret | any test key |
| `PUBLIC_BASE_URL` | Start of share links and tus addresses | required | `http://localhost:8080` |
| `DOWNLOAD_BASE_URL` | The download origin | required | `http://localhost:8081` |
| `CORS_ORIGINS` | Origins of your web app | required | `http://localhost:5173` |
| `S3_ENDPOINT` | The storage, as your service sees it | required | Compose |
| `S3_PUBLIC_ENDPOINT` | The storage, as the client sees it | required | `http://localhost:8333` |
| `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Bucket and keys | required, secret | Compose |
| `DEFAULT_QUOTA_BYTES` | Space of a new account | `10737418240` | `2147483648` |
| `MAX_FILE_BYTES` | Largest file | `5368709120` | `1073741824` |
| `UPLOAD_PART_BYTES` | Size of a part, at least 5 MiB | `8388608` | `5242880` |
| `UPLOAD_TTL_SECONDS` | End of an upload without activity | `86400` | `20` |
| `UPLOAD_SWEEP_SECONDS` | How often ended uploads are cleaned up | `300` | `2` |
| `UPLOAD_IDLE_SECONDS` | How long a silent tus request may stay open | `30` | `2` |
| `DOWNLOAD_URL_TTL_SECONDS` | Life of a download address | `300` | `5` |
| `MAX_IMAGE_PIXELS` | Largest picture | `50000000` | `50000000` |
| `ZIP_MAX_RATIO`, `ZIP_MAX_UNPACKED_BYTES` | Limits for archives | `100`, `2147483648` | the same |
| `PROCESSING_TIMEOUT_SECONDS` | Time for one file in the worker | `300` | `120` |
| `APP_ENV` | `production`, `development` or `test` | `production` | `test` |

## 19. Run and test

In your repository, these should work when you are finished:

```bash
docker compose up --wait          # everything, including two APIs and the worker
npm test                          # your own tests
```

Then, from the root of this course repository:

```bash
BASE_URL=http://localhost:8080 npx tsx --test "16-capstone/05-docdrop-express/acceptance/*.test.ts"
```

See [acceptance/README.md](acceptance/README.md) for the variables and for running one milestone at a time.

## 20. When you are done

- You can switch off your Wi-Fi ten times during an upload, and the file is still correct.
- You can upload a gigabyte, and the memory graph of your API stays flat.
- You can let 20 uploads race for the last free space, and explain why exactly the right number wins.
- You can upload a hostile file in front of others, and tell them which of your walls stopped it.

---

← [ParcelTrack](../04-parceltrack-express/) · [Build it: milestones](milestones.md) →
