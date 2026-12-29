# Docker Compose — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One file describes services, volumes and networks. `up` starts it in dependency order, `down` removes it.

## Conditions
`service_started` (default) · `service_healthy` (healthcheck passes) · `service_completed_successfully` (one-off job exited 0)

## Data
container layer: dies with `down` · named volume: dies with `down -v` · bind mount: a host folder, survives everything

## Network
inside: `service:containerPort` · outside: `localhost:publishedPort` · `localhost` in a container = the container itself

## What trips people up
- Healthy in Compose does not make your app's retries unnecessary.
- `.env` fills the compose file. `env_file:` fills the container.
- `"5432:5432"` publishes on all interfaces and bypasses `ufw`.
- A bind mount over `/app` hides the image's `node_modules`.
- `compose.override.yaml` is merged silently: check it when behaviour differs between laptops.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
