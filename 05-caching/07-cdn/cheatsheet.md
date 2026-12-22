# CDNs — Cheat Sheet

```
assets with a hash     Cache-Control: public, max-age=31536000, immutable
HTML                   Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=300
public API             Cache-Control: public, max-age=5, s-maxage=30
personal               Cache-Control: private, no-store
CDN only               CDN-Cache-Control: max-age=600            (RFC 9213)
tags                   Cache-Tag: product-42, category-7         (name differs by provider)
```

```bash
curl -sI https://example.com/ | grep -iE 'cache|age|vary|etag'
curl -sI 'https://example.com/?utm_source=x' | grep -i cache      # same entry?
curl -s -o /dev/null -w '%{time_starttransfer}\n' https://example.com/
```

| Hit ratio is low? | Check |
|---|---|
| Many misses for the same page | Query strings, cookies, `Vary` |
| Everything is `BYPASS` | `Set-Cookie`, `private`, dashboard rules |
| Hits fall after each deploy | Full purges |
| Rare content | Tiered cache, longer TTL |
