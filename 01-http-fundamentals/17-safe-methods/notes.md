# Safe Methods — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Safe = the client does not ask for a change. Therefore any program may call it at any time.

## Who calls your GET URLs without a click
Crawlers · link previews in chat apps · browser prefetch · mail scanners · monitoring · proxies that retry · restored tabs

## How properties relate
```
            safe   idempotent   cacheable
GET, HEAD    ✅        ✅           ✅
OPTIONS      ✅        ✅           ❌
PUT, DELETE  ❌        ✅           ❌
POST         ❌        ❌         rarely
PATCH        ❌        ❌           ❌
```

## The test
"Would a user complain if this happened because a robot opened the link?" If yes, it must not be a GET.

## What trips people up
- "Mark as read" on GET: previews mark messages as read.
- One-time links used up by security scanners.
- `SameSite=Lax` cookies **are** sent on top-level GET navigation.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
