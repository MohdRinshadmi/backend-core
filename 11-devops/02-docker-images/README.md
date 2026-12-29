# Topic 02 — Docker Images

> A Dockerfile is a recipe that runs again and again. Write it so that the slow steps are rarely repeated and nothing ends up in the dish that does not belong there.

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

**A bakery that bakes the same cake every day.**

The dough base takes an hour, the decoration five minutes. If the baker starts from scratch whenever the decoration changes, the day is gone. So the base is made once and kept, as long as the flour and eggs are the same (**layer cache**).

The kitchen is full of tools, bowls and scraps. The customer only gets the cake, in a clean box (**multi-stage build**).

Nobody packs the shopping list with the baker's bank card into the box (**.dockerignore**, **build secrets**).

And "the usual flour" changes when the mill changes its recipe. A careful baker writes down the batch number (**digest**).

## A Dockerfile for Node

```dockerfile
# syntax=docker/dockerfile:1
FROM node:22-slim@sha256:<digest> AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci          # all dependencies, cached between builds
COPY . .
RUN npm run build && npm prune --omit=dev                # compile, then drop devDependencies

FROM node:22-slim@sha256:<digest>
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/package.json ./
USER node                                                # not root
EXPOSE 3000
CMD ["node", "dist/server.js"]                           # exec form: node receives the signals
```

And next to it a `.dockerignore`:

```
node_modules
.git
.env*
dist
coverage
*.log
```

Every line has a reason. The rest of this lesson explains them.

## The cache: order matters

Each instruction creates a layer. Docker reuses a layer if **its parent is the same, the instruction is the same, and for `COPY`, the copied files are the same**. As soon as one step misses, every step after it is rebuilt.

So put what changes rarely at the top, and what changes often at the bottom:

| Dockerfile | 20 commits, 2 of them change dependencies |
|---|---|
| `COPY . .` then `RUN npm ci` | 1,220 s: `npm ci` runs on every commit |
| `COPY package*.json`, `RUN npm ci`, then `COPY . .` | **412 s**: `npm ci` only when the lock file changes |

From the script. After a pure code change, the careful file only rebuilds `COPY . .` and `RUN npm run build`.

A cache mount (`--mount=type=cache,target=/root/.npm`) goes further: even when `npm ci` has to run, it finds the packages it downloaded last time.

In CI, the machine is new each time, so the cache must be stored somewhere: `--cache-from` and `--cache-to` with the registry or the CI cache (Topic 08).

## The build context and .dockerignore

`docker build .` first sends the whole folder to the builder. Without `.dockerignore`, from the script:

| | Context | bcrypt built for | `.env` in the image |
|---|---|---|---|
| Without `.dockerignore` | 380 MB | **win32-x64** | **yes** |
| With `.dockerignore` | 0.4 MB | linux-x64 | no |

The second column is a nasty one. `npm ci` installed Linux modules, then `COPY . .` copied the laptop's `node_modules` over them. Native modules from Windows or macOS crash in the Linux container with "invalid ELF header".

And the `.env` with the production password is now in a layer, readable by anybody who can pull the image (Topic 01).

## Multi-stage builds

The build needs TypeScript, test tools, compilers and source files. Running needs none of that. A multi-stage build uses one image to build and copies only the results into a second, clean one.

Typical sizes from the script:

| Final image | MB | Pull at 50 MB/s |
|---|---|---|
| One stage, `node:22` | 1,458 | 29 s |
| One stage, `node:22-slim` | 578 | 12 s |
| Multi-stage, final `node:22-slim` | **283** | 6 s |
| Multi-stage, final distroless | 193 | 4 s |

Smaller images pull faster on every node at every deploy and every scale-up. They also contain fewer programs, so fewer known vulnerabilities and less for an attacker to use. A distroless image has no shell at all.

**Alpine** is small too, but uses `musl` instead of `glibc`. Some native modules and DNS behave differently. `slim` (Debian) is the safe default.

## Tags move, digests do not

`node:22-slim` is a name that the maintainers point at a new image with every patch release. From the script: the same commit built on Monday and on Friday gets two different base images. A bug can appear without anybody changing a line.

Pin the base by digest: `FROM node:22-slim@sha256:…`. A bot (Renovate, Dependabot) opens a pull request when a new one appears. The update is then deliberate, tested and visible in the history.

The same applies to your own images. Tag them with the **git commit**, not with `latest`:

```bash
docker build -t ghcr.io/acme/api:3f9c2a1 .
```

`latest` does not mean the newest. It is only the tag used when none is given.

## Who receives SIGTERM

`docker stop` (and Kubernetes) sends SIGTERM to **PID 1**, waits 10 s (30 s in Kubernetes), then sends SIGKILL. Two rules make this tricky:

- A shell in between does not pass signals on.
- **PID 1 ignores every signal it has no handler for.** The kernel does not apply the default "terminate" to it.

From the script:

| How it starts | PID 1 | `docker stop` |
|---|---|---|
| `CMD npm start` (shell form) | sh | killed after 10 s |
| `ENTRYPOINT ["./start.sh"]` without `exec` in it | sh | killed after 10 s |
| `CMD ["node", "dist/server.js"]`, no handler | node | killed after 10 s |
| The same with `docker run --init` | tini | exits at once |
| `CMD ["node", "dist/server.js"]` + SIGTERM handler | node | **finishes requests, exits** |

Use the exec form (JSON array), start `node` directly, and handle SIGTERM (Module 09, Topic 09). In a start script, end with `exec node dist/server.js`. `--init` (or `tini`) also cleans up zombie processes if your app starts child processes.

## Secrets during the build

A private npm registry needs a token during `npm ci`. Never `COPY` it and never pass it with `ARG`, which is stored in the image's history. Use a build secret, which is mounted for one `RUN` only and is never in a layer:

```dockerfile
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci
```
```bash
docker build --secret id=npmrc,src=$HOME/.npmrc .
```

## In production

- **Scan images** in CI (Trivy, Grype, Docker Scout) and fail on critical vulnerabilities that have a fix.
- **Build for the right CPU.** An image built on an Apple M-series laptop is `arm64`. On an `amd64` server it fails with "exec format error". `docker buildx build --platform linux/amd64,linux/arm64`.
- **Run as a non-root user**, and consider `readOnlyRootFilesystem` (Topic 05).
- **Labels:** the git commit and source URL (`org.opencontainers.image.revision`) make every running image traceable.
- **Build once.** The image tested in CI is the one deployed (Topic 09).

## Common mistakes

- `COPY . .` before installing dependencies.
- No `.dockerignore`: secrets, `.git` and the laptop's `node_modules` in the image.
- `CMD npm start`: signals lost, every stop takes 10 s and cuts open requests.
- `FROM node:latest`: the image changes under you.
- Tagging deploys with `latest`, so nobody knows which version runs, and rollbacks are guesswork.
- Installing devDependencies and build tools in the final image.

## Advantages and disadvantages

**Advantages**

- Fast rebuilds through the cache, small images through multi-stage.
- Reproducible: the same Dockerfile, commit and digests give the same image.
- The recipe for the environment lives in the repository and is reviewed like code.

**Disadvantages**

- The cache rules are easy to break without noticing.
- Pinned digests need a process to update them, or they age.
- Multi-architecture builds are slow without native builders.

## When to use it, and when not

**Use it when**

- Every service you ship as a container.

**Avoid it when**

- A buildpack (Cloud Native Buildpacks, Heroku-style) or a platform's builder gives you a good image without a Dockerfile, and you do not need control.

## Interview questions

**How do you make Docker builds fast?** Order instructions from rarely to often changed: copy the package files, install, then copy the code. Use a `.dockerignore`, cache mounts for the package manager, and a shared cache in CI.

**Why should a Node container not start with `npm start`?** The shell form puts a shell at PID 1 that does not pass SIGTERM on, so the app is killed after the grace period. Start `node` directly in exec form and handle SIGTERM.

## Exercises

1. Which steps rebuild if only a file in `src/` changes, in the Dockerfile above?
2. Why is `ARG NPM_TOKEN` not a safe way to pass a token?

<details><summary>Answers</summary>

1. `COPY . .` and `RUN npm run build` in the build stage, and the `COPY --from=build` of `dist` in the final stage. `npm ci` comes from the cache.
2. Build arguments are recorded in the image's history and metadata. Anybody with the image can read them.
</details>

## Summary

Order a Dockerfile so that slow, rarely changing steps come first: package files, install, then code. Keep the build context small and clean with `.dockerignore`. Build in one stage and run from a second, small one that gets only the output and production dependencies. Pin base images by digest and tag your own with the commit. Start `node` directly in exec form and handle SIGTERM. Pass secrets as build secrets, never through `COPY` or `ARG`.

## Quiz

1. When does Docker reuse a cached layer?
2. What does `.dockerignore` protect against, besides a large context?
3. What does a multi-stage build leave out of the final image?
4. Why pin `FROM` by digest?
5. Why does node as PID 1 without a handler not stop on SIGTERM?

<details><summary>Quiz answers</summary>

1. When the parent layer, the instruction and, for `COPY`, the copied files are the same.
2. Secrets like `.env` ending up in the image, and the laptop's `node_modules` overwriting the Linux ones.
3. Compilers, devDependencies, source files and everything else only needed for building.
4. A tag can point to a new image at any time. A digest always means the same content.
5. The kernel does not apply default signal actions to PID 1. Without a handler, SIGTERM is ignored.

</details>

## Runnable code

- [code/build-cache.ts](code/build-cache.ts): Docker's cache rules with two orders of instructions, a build without `.dockerignore`, multi-stage sizes, a tag that moves, and who receives SIGTERM

---

← [Containers](../01-containers/) · [Docker Compose](../03-docker-compose/) →
