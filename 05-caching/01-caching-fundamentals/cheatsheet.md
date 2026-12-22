# Caching Fundamentals — Cheat Sheet

```
average time = hit × cache + (1 − hit) × (cache + source)
database load = requests × (1 − hit)
memory needed ≈ number of hot items × (average size + overhead of some 50–100 bytes)
```

| Layer | Typical time | Shared by | Can you purge it? |
|---|---|---|---|
| Browser | 0–5 ms | One user | No |
| CDN | 10–50 ms | Everyone nearby | Yes |
| Process memory | under 1 µs | One instance | By message |
| Redis | 0.5–1 ms | All instances | Yes |
| Database buffers | 1–5 ms | All | Automatic |

**Checklist:** TTL set · key complete · errors not cached for long · hit rate measured · works with an empty cache · size limited
