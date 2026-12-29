# Docker Images — Cheat Sheet

```dockerfile
# syntax=docker/dockerfile:1
FROM node:22-slim@sha256:<digest> AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim@sha256:<digest>
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]
```

```bash
docker build -t ghcr.io/acme/api:$(git rev-parse --short HEAD) .
docker build --secret id=npmrc,src=$HOME/.npmrc .
docker buildx build --platform linux/amd64,linux/arm64 --push -t ghcr.io/acme/api:3f9c2a1 .
docker buildx build --cache-from type=registry,ref=ghcr.io/acme/api:cache \
                    --cache-to type=registry,ref=ghcr.io/acme/api:cache,mode=max .
docker history ghcr.io/acme/api:3f9c2a1      # which layer is large?
trivy image ghcr.io/acme/api:3f9c2a1         # known vulnerabilities
```

```sh
#!/bin/sh
# start.sh: prepare, then hand PID 1 to node
set -e
exec node dist/server.js
```

| Form | PID 1 | SIGTERM reaches node |
|---|---|---|
| `CMD npm start` | sh | no |
| `CMD ["node", "x.js"]` | node | yes (needs a handler) |
| `--init` / tini | tini | yes, forwarded |
