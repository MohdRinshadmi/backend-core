# Caching Headers — Cheat Sheet

| Goal | `Cache-Control` |
|---|---|
| `app.3f9a1c.js` | `public, max-age=31536000, immutable` |
| HTML | `no-cache` |
| Public API | `public, max-age=30, s-maxage=300, stale-while-revalidate=60` |
| User's own data | `private, no-cache` |
| Secrets | `no-store` |
| Survive an outage | add `stale-if-error=86400` |

```bash
curl -sI URL | grep -i -E 'cache-control|age|etag|expires|vary'
curl -sI -H 'Cache-Control: no-cache' URL      # ask caches to revalidate
```

**DevTools, Size column:** "memory cache" and "disk cache" mean no request was sent. 304 means it was revalidated.
