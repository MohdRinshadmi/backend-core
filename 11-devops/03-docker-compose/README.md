# Topic 03 — Docker Compose

> One file that starts your whole system on a laptop: the API, the worker, the database, the cache. And one command that removes it again.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A theatre's stage plan.**

The plan lists every actor, where they stand and who enters after whom (**services** and **depends_on**). "The king enters when the throne is in place" is not the same as "when the stagehand has started carrying it" (**healthy** vs **started**).

The actors talk to each other by role name, not by home address (**service names as DNS**). The props stay in the store room between performances, but the chalk marks on the floor are wiped every evening (**volumes** vs the container's own layer).

And one plan is enough to put on the same play in another theatre tomorrow.

## The problem

A new colleague joins. The README says: install Postgres 16, create a user, install Redis, set eleven environment variables, run the migrations, start the API, start the worker in a second terminal. Two days later it works, with Postgres 14, because that was already installed.

Compose describes all of that in one file, with exact versions, and `docker compose up` starts it.

## A compose file

```yaml
# compose.yaml
services:
  db:
    image: postgres:16.4
    environment:
      POSTGRES_PASSWORD: dev
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "127.0.0.1:5433:5432"            # only reachable from this laptop
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 2s
      timeout: 3s
      retries: 15

  redis:
    image: redis:7.4

  migrate:
    build: .
    command: ["node", "dist/migrate.js"]
    environment:
      DATABASE_URL: postgres://postgres:dev@db:5432/postgres
    depends_on:
      db: { condition: service_healthy }

  api:
    build: .
    ports: ["127.0.0.1:3000:3000"]
    env_file: .env.dev
    environment:
      DATABASE_URL: postgres://postgres:dev@db:5432/postgres
      REDIS_URL: redis://redis:6379
    depends_on:
      migrate: { condition: service_completed_successfully }
      redis: { condition: service_started }

  worker:
    build: .
    command: ["node", "dist/worker.js"]
    environment:
      DATABASE_URL: postgres://postgres:dev@db:5432/postgres
    depends_on:
      migrate: { condition: service_completed_successfully }

volumes:
  pgdata:
```

`api` and `worker` are the same image with different commands. `migrate` runs once and exits.

## Started is not ready

`depends_on: [db]` only waits until the db **container** has been started. Postgres needs another second or more to initialize. From the script, with a database that listens after 600 ms:

| The API starts with | Result |
|---|---|
| No `depends_on` | ECONNREFUSED, exit 1, restart loop |
| `depends_on: db` | ECONNREFUSED, exit 1, restart loop |
| `condition: service_healthy` | Connected after about 650 ms, 1 attempt |
| No condition, but the app retries with backoff | Connected after about 780 ms, 5 attempts |

Do **both**. The healthcheck makes local startup clean. The retries are needed anyway, because in production nothing orders startup, and the database restarts while your API keeps running (Module 07, Topic 09).

A healthcheck must test what the dependents need: `pg_isready`, `redis-cli ping`, or an HTTP `/health`. "The process runs" is not enough.

## Startup order

Compose builds a graph from `depends_on` and starts in waves. From the script:

```
db + redis  →  migrate  →  api + worker
```

| Condition | Waits until |
|---|---|
| `service_started` (default) | The container has been started |
| `service_healthy` | Its healthcheck passes |
| `service_completed_successfully` | It has exited with code 0 (for one-off jobs like migrations) |

A cycle (`api` needs `worker`, `worker` needs `api`) is refused. If two services really need each other, neither may need the other at startup. Each must retry.

## Which data survives

The container's own writable layer lives only as long as the container (Topic 01). From the script, with three rows written into SQLite:

| Data in | Then | Rows left |
|---|---|---|
| No volume | `stop` + `start` | 3 (the same container) |
| No volume | `down` + `up` | **0** |
| Named volume | `down` + `up` | 3 |
| Named volume | `down -v` + `up` | **0** (`-v` deletes volumes) |
| Bind mount (`./data:/data`) | `down -v` + `up` | 3 (a folder of your laptop) |

- **Named volume** (`pgdata:/var/lib/...`): managed by Docker. The default for databases.
- **Bind mount** (`./src:/app/src`): a folder of the host. Used for live code reload in development. Slow on Mac and Windows.
- **tmpfs**: in memory. For scratch data that must not touch the disk.

`docker compose down -v` is the reset button for a clean database. Know when you press it.

## Names and networks

Compose creates a network per project. Each service is reachable under its **name**: `db`, `redis`, `api`. From the script:

| From | To | Result |
|---|---|---|
| api | `db:5432` | connected |
| api | `localhost:5432` | refused: localhost is the api container itself |
| api | `db:5433` | refused: published ports are for the host |
| web (only on `frontend`) | `db:5432` | unknown host: no shared network |
| your laptop | `localhost:5433` | connected, via the published port |

Two rules that cause most confusion:

- **Inside** the network, use the service name and the **container** port. **Outside**, use `localhost` and the **published** port.
- `ports: ["5432:5432"]` publishes on **all** interfaces of the host. On a server, Docker opens it past firewalls like `ufw`. Write `127.0.0.1:5432:5432`, or do not publish at all if only other containers need it.

Separate networks (`frontend`, `backend`) keep the web container away from the database.

## Configuration

- `environment:` values in the file. `env_file:` loads a file into the container.
- A `.env` file next to `compose.yaml` fills `${VARIABLES}` **in the compose file itself**. It is not automatically passed into containers. Two different mechanisms with similar names.
- `compose.override.yaml` is merged automatically: put developer-only settings there (bind mounts, debug ports). `docker compose -f compose.yaml -f compose.ci.yaml up` merges others explicitly.
- `profiles: [tools]` keeps optional services (an admin UI, a mail catcher) off unless asked for: `docker compose --profile tools up`.

## Development and CI

- **Live reload:** bind-mount the source, and run `tsx watch`. Or use `docker compose watch`, which syncs files and rebuilds on changes to `package.json`.
- **Integration tests in CI:** `docker compose up -d --wait` starts everything and waits for all healthchecks, then run the tests, then `docker compose down -v`. The same stack as on every laptop.
- Pin image versions (`postgres:16.4`), as in production. `postgres:latest` will one day jump to a new major version with an incompatible data format.

## Is it for production?

Compose runs containers on **one** host. If the host dies, everything dies. There is no rolling update across machines, no rescheduling, no autoscaling.

It is fine for a small internal tool on one VM. For anything that must survive a machine failure, use an orchestrator like Kubernetes (Topic 04) or a managed container service (ECS, Cloud Run).

## Common mistakes

- `depends_on` without a condition, and wondering why the API crashes on the first start.
- `localhost` in the connection string inside a container.
- Publishing database ports on `0.0.0.0` on a server.
- `latest` tags for databases.
- Bind-mounting the whole project over `/app`, which hides the `node_modules` installed in the image. Add an anonymous volume `- /app/node_modules`.
- Putting real secrets in `compose.yaml` and committing it.

## Advantages and disadvantages

**Advantages**

- The whole system starts with one command, the same on every laptop and in CI.
- Exact versions of every dependency, written down and reviewed.
- Easy to reset to a clean state.

**Disadvantages**

- One host only, no high availability.
- Differs from production in details (networks, secrets, limits), unless you are careful.
- Slow bind mounts on Mac and Windows.

## When to use it, and when not

**Use it when**

- Local development with several services and databases.
- Integration tests in CI.
- Small, single-server deployments where downtime during a host failure is acceptable.

**Avoid it when**

- You need several hosts, self-healing or rolling updates: use Kubernetes or a managed service.

## Interview questions

**What is the difference between `depends_on` and a healthcheck condition?** Plain `depends_on` waits until the container has started. `condition: service_healthy` waits until its healthcheck passes, meaning the service actually accepts work. The application should still retry connections.

**Why does `localhost:5432` not work from the API container?** Each container has its own network namespace. localhost is the container itself. Use the service name `db`, which Compose resolves to the database container.

## Exercises

1. The database is published as `"5433:5432"`. Which address does the API container use, and which does your laptop use?
2. After `docker compose down`, the database is empty. What is missing in the file?

<details><summary>Answers</summary>

1. The API uses `db:5432`. The laptop uses `localhost:5433`.
2. A named volume for the data directory. Without it, the data was in the container's writable layer.
</details>

## Summary

Compose describes a multi-container system in one file and starts it with one command. `depends_on` orders startup, but only a healthcheck condition waits until a service is ready, and applications must retry anyway. Data survives `down` only in volumes, and `down -v` deletes those too. Services find each other by name on a shared network, using the container port. Published ports are for the host, and should bind to 127.0.0.1. Compose is ideal for development and CI, not for systems that must survive a host failure.

## Quiz

1. What does `service_completed_successfully` wait for?
2. Which data is lost on `docker compose down`, and which on `down -v`?
3. What does the `.env` file next to `compose.yaml` do?
4. Why bind published ports to 127.0.0.1 on a server?
5. Why is Compose usually not used for production?

<details><summary>Quiz answers</summary>

1. That the service exited with code 0. Used for migrations and other one-off jobs.
2. `down`: everything in the containers' own layers. `down -v`: also named volumes.
3. It fills `${VARIABLES}` in the compose file. It is not passed into the containers by itself.
4. Otherwise the port is open on every interface, and Docker opens it past host firewalls.
5. It runs on one host, without failover, rescheduling or rolling updates across machines.

</details>

## Runnable code

- [code/compose.ts](code/compose.ts): A database that is started but not ready, met in four ways over real TCP, startup waves and a refused cycle, which SQLite data survives `stop`, `down` and `down -v`, and which names and ports work from where

---

← [Docker Images](../02-docker-images/) · [Kubernetes Basics](../04-kubernetes-basics/) →
