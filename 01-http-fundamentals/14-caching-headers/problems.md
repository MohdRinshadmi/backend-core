# Caching Headers — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. HTTP caching proxy
Build a proxy that honours `max-age`, `s-maxage`, `private`, `no-store`, `Vary`, `Age` and revalidation with ETags. Add an `X-Cache: HIT` or `MISS` header.

**Hint:** RFC 9111 describes the algorithm. Add single-flight so that many misses cause one origin request.

## 2. Cache poisoning lab
Make an origin that builds links from `X-Forwarded-Host`. Through your proxy, store a poisoned page for other users. Then fix it in two different ways.

## 3. Zero-downtime assets
Deploy version 2 of a site while users still have version 1's HTML open. Show the failure when old assets are deleted, then design the cleanup rule.

## 4. Measure it
Load a page with 30 assets under three policies: `no-store`, `no-cache`, and hashed with `immutable`. Compare requests, bytes and time on a repeat visit, with 100 ms of added delay.
