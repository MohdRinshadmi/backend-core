# RBAC, ABAC and ReBAC — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One question everywhere: `can(user, action, object)`. The models differ in how they answer.

## Models in one line each
- **ACL**: object has a list of users.
- **RBAC**: user → role → permissions.
- **ABAC**: rule over attributes of user, object and context.
- **ReBAC**: is there a path in the graph from user to object?

## Growth path
owner checks → roles → permissions → conditions → policy engine

## Multi-tenant rule
Tenant check first, before any role. An admin is admin **of their tenant**. Add row-level security as a second wall.

## Lists
A check on one object is easy. For lists, turn the rule into a `WHERE`. Do not filter after loading, or pages come out half empty.

## What trips people up
- A super-admin flag that skips all checks and all logging.
- Roles cached in tokens.
- Forgetting exports, search, notifications and background jobs.
- Letting users approve their own requests (separation of duties).

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
