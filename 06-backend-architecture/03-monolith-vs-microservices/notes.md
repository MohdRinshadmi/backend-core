# Monolith vs Microservices — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
A split buys independence, and pays with the network.

## Steps, each only when needed
modules → separate processes from the same code (API, worker) → one or two services → many services

Often the second step is enough: the same code, started in different roles.

## Checks before splitting
- Can the new service do its job without calling back?
- Does it have its own data?
- Is there a team for it?
- Can you deploy and watch it automatically?

## Conversations between parts
Many small calls between two services are a sign that the border is in the wrong place.

## What trips people up
- "Independent" services with one shared database.
- Integration tests that need all 30 services running.
- Splitting the code but not the data, and stopping there.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
