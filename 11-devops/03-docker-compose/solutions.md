# Docker Compose — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Plain `depends_on` only waits until the db container is started. The database inside it still needs 600 ms before it listens, and the API connects within 20 ms.

**2.** In production nothing orders startup, and the database can restart or fail over at any time while the API runs. Retries with backoff handle both.

**3.** `stop` keeps the container, and its writable layer with it. Only removing the container (`down`, or a recreate after an image change) deletes it.

## B. Build

**4.** `seed: { migrate: "service_completed_successfully" }` and `api: { seed: "service_completed_successfully", … }`. Waves: db + redis → migrate → seed + worker → api.

**5.** Only the app with retries, if it retries on every lost connection and not only at startup. Compose conditions apply only at startup.

**6.** Four services, and `mailpit: { image: axllent/mailpit, profiles: [tools], ports: ["127.0.0.1:8025:8025"] }`. The API sends SMTP to `mailpit:1025`.

**7.** `test: ["CMD", "node", "-e", "fetch('http://localhost:3000/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]`.

## C. Reason

**8.** Bind mounts across the VM boundary. Mount only what must be live, keep `node_modules` in a volume, or use `docker compose watch` to sync instead of mount.

**9.** Redis without a password is open to the internet, and Docker's published port bypasses `ufw`. Attackers scan for it within minutes and use `CONFIG SET` to write files or run miners. Bind to 127.0.0.1 or do not publish.

**10.** What happens when the VM dies, and how long may that take? How do you deploy without downtime? Where are backups? How are secrets handled? If the answers are acceptable, Compose can be fine. Otherwise, a managed container service.
