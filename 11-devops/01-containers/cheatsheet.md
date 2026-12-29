# Containers — Cheat Sheet

```bash
docker run --rm -it node:22-slim sh          # start, interactive, remove at the end
docker run -d --name api -p 3000:3000 my/api:1.4.2
docker ps                                    # running containers
docker logs -f api                           # stdout and stderr
docker exec -it api sh                       # look inside (never to fix production)
docker stop api                              # SIGTERM, then SIGKILL after 10 s
docker rm api                                # writable layer is gone now
```

```bash
docker image ls                              # images and sizes
docker history my/api:1.4.2                  # layers and the instruction that made each
docker image inspect my/api:1.4.2 --format '{{json .RootFS.Layers}}'
docker save my/api:1.4.2 -o api.tar          # every layer as a tar: anybody can read them
docker system df                             # space used by images, containers, volumes
```

```bash
# Limits, enforced by cgroups
docker run --memory 512m --cpus 1 my/api:1.4.2
docker stats                                 # live usage against the limits
```

| Container | VM |
|---|---|
| shares the kernel | own kernel |
| ms to start, MB in size | s–min, GB |
| namespaces + cgroups | hypervisor |
