# Memcached vs Redis — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Memcached: one simple job over all cores. Redis: many jobs, one command at a time.

## Deciding in three questions
1. Do I need more than get, set and delete? → Redis
2. Must data survive a restart? → Redis
3. Is it a huge, simple cache on large machines? → Memcached is worth measuring

## Slabs
Memory is divided into classes of fixed chunk sizes. No fragmentation between classes, a little waste inside each chunk. Eviction happens **per class**, so one size can be evicting while another has room.

## Leases
```
reader: get → miss + token 17
writer: update DB, delete key → token 17 is cancelled
reader: set with token 17 → refused, the old value does not get in
```
Other readers who miss meanwhile get no token. They wait a moment or use the old value, so there is no stampede either.

## Losing a server
`hash % N`: almost everything moves. Consistent or rendezvous hashing: only the lost server's share.

## What trips people up
- Memcached keys: 250 bytes at most, no spaces.
- A TTL over 30 days is read as a Unix timestamp. `60*60*24*31` therefore means a date in 1970, and the entry expires at once.
- Client libraries with different hash methods do not find each other's keys.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
