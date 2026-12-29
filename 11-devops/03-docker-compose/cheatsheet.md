# Docker Compose — Cheat Sheet

```bash
docker compose up -d --build        # build and start in the background
docker compose up -d --wait         # …and wait until every healthcheck passes (CI)
docker compose ps                   # state and health
docker compose logs -f api worker   # follow logs
docker compose exec db psql -U postgres
docker compose run --rm migrate     # a one-off command in a new container
docker compose restart api
docker compose down                 # remove containers and network, keep volumes
docker compose down -v              # …and volumes: clean database
docker compose config               # the merged, final file: debug overrides and variables
docker compose --profile tools up   # include optional services
docker compose watch                # sync code, rebuild on dependency changes
```

```yaml
services:
  db:
    image: postgres:16.4
    volumes: [pgdata:/var/lib/postgresql/data]
    ports: ["127.0.0.1:5433:5432"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 2s
      retries: 15
  api:
    build: .
    depends_on:
      db: { condition: service_healthy }
    volumes:
      - ./src:/app/src             # live code
      - /app/node_modules          # keep the image's modules visible
volumes:
  pgdata:
```

| Want | Use |
|---|---|
| keep data between `down`/`up` | named volume |
| edit code live | bind mount |
| wait for readiness | healthcheck + `service_healthy` |
| one-off job before start | `service_completed_successfully` |
| optional service | `profiles:` |
