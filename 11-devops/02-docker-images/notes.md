# Docker Images — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Rarely changed steps first, often changed last. Build in one stage, run from a small second one.

## Cache key of a layer
parent layer + instruction + (for COPY) content of the copied files → one miss rebuilds everything below

## Good Node image
pinned slim base · package files → `npm ci` → code → build → prune · final stage: dist + prod deps · `USER node` · exec-form `CMD ["node", …]`

## Signals
`docker stop`: SIGTERM to PID 1, 10 s (Kubernetes 30 s), SIGKILL · shell in between: lost · PID 1 without a handler: ignored

## What trips people up
- `COPY . .` after `npm ci` copies the laptop's native modules over the Linux ones without `.dockerignore`.
- `ARG` values are stored in the image's history.
- Alpine uses musl: some native modules and DNS behave differently.
- An image built on an ARM laptop does not run on amd64 servers ("exec format error").
- `latest` is not the newest image, only the default tag.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
