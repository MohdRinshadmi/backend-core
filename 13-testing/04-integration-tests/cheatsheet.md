# Integration Tests — Cheat Sheet

```ts
// rollback per test (one shared connection)
beforeEach(() => db.exec("BEGIN"));
afterEach(() => db.exec("ROLLBACK"));

// PostgreSQL: truncate everything between tests
await sql`TRUNCATE customers, orders, accounts RESTART IDENTITY CASCADE`;

// PostgreSQL: database per worker from a template
await admin.query(`CREATE DATABASE test_${workerId} TEMPLATE app_template`);
```

```ts
import { PostgreSqlContainer } from "@testcontainers/postgresql";
const pg = await new PostgreSqlContainer("postgres:17").withTmpFs({ "/var/lib/postgresql/data": "rw" }).start();
```

```yaml
# GitHub Actions service container
services:
  postgres:
    image: postgres:17
    env: { POSTGRES_PASSWORD: test }
    ports: ["5432:5432"]
    options: --health-cmd pg_isready --health-interval 2s
```

| Speed-up | |
|---|---|
| SQLite | `PRAGMA synchronous = OFF; PRAGMA journal_mode = MEMORY` or `:memory:` |
| PostgreSQL | `-c fsync=off -c synchronous_commit=off -c full_page_writes=off`, tmpfs data dir |
| Everywhere | Containers and migrations once per run; parallel files with separate databases |

| SQL traps to test | |
|---|---|
| LIKE wildcards in input | `ESCAPE '\'` |
| Case-sensitive uniqueness | `COLLATE NOCASE` / `citext` / `lower()` index |
| Foreign keys off (SQLite) | `PRAGMA foreign_keys = ON` per connection |
| Multi-step writes | transactions |
| Time zones | store UTC, `timestamptz` |
