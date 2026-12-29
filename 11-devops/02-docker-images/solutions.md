# Docker Images — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** `COPY . .` copies the source code, which changes with each commit. The cache misses there, so `npm ci` (45 s) and the build (15 s) run every time: 20 × 61 s.

**2.** `npm ci` installs Linux modules into `/app/node_modules`. Then `COPY . .` sends the whole folder, including the laptop's `node_modules`, and overwrites the files at the same paths.

**3.** As PID 1, node gets no default action for SIGTERM. Without a handler, the signal is ignored, and Docker kills it with SIGKILL after 10 s.

## B. Build

**4.** `npm ci` refuses to run without a lock file (or, with `npm install`, resolves new versions). And a lock file change would not invalidate the cache of the install step.

**5.** Keep a set of lock contents seen before in the builder. When `npm ci` misses but a cache entry exists, cost 10 s instead of 45 s.

**6.** `node_modules`, `.git`, `.env*`, `coverage`, `dist`, `docs`. Check with a build that prints the context size.

**7.** `#!/bin/sh`, `set -e`, `node dist/migrate.js`, `exec node dist/server.js`. Better still, run migrations as a separate job before the deploy (Topic 09).

## C. Reason

**8.** The local cache is empty on a fresh machine. Export and import the cache: `--cache-to`/`--cache-from` with the registry or the CI's cache backend.

**9.** Native modules (bcrypt, sharp, canvas) need musl builds. DNS resolution differs. Test the image with real traffic. Often `slim` plus a multi-stage build saves more with fewer surprises.

**10.** Let a bot update the digest in a pull request whenever the base image changes, and rebuild on that. Rebuilds without changes produce the same image. Nightly rebuilds are fine as long as the result is tested and recorded, not silently deployed.
