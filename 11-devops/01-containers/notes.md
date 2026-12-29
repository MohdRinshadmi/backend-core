# Containers — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Container = process + namespaces (view) + cgroups (limits) + root filesystem from an image. One shared kernel.

## Image
read-only layers (digest = hash of content) + config (command, env, user) → shared, cached, pulled once

## Running container
image layers + one thin writable layer · write = copy up · delete = whiteout · removed with the container

## Ecosystem
OCI format → built by Docker/BuildKit/Buildah → stored in a registry → run by containerd/CRI-O → runc creates the process

## What trips people up
- Docker on Mac and Windows runs a hidden Linux VM. Bind mounts are slower there.
- A later `RUN rm` hides files but ships them. Secrets stay readable in the lower layer.
- Data in the container's filesystem dies with the container.
- Root in the container is root on the host if the process breaks out.
- A timestamp or random value written during the build defeats the cache.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
