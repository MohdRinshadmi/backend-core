# Caching Headers — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Fresh → use silently. Stale → ask. Changed → replace.

## Decision
```
Sensitive?                      no-store
Personal?                       private, no-cache
Name changes with the content?  public, max-age=31536000, immutable
Public, may be a bit old?       public, max-age=60, s-maxage=600, stale-while-revalidate=60
Otherwise                       no-cache + ETag
```

## Who obeys what
| | Browser | CDN |
|---|---|---|
| `max-age` | ✅ | ✅ unless `s-maxage` |
| `s-maxage` | ignored | ✅ |
| `private` | stores | must not store |
| `no-store` | must not store | must not store |

## What trips people up
- No header at all allows **heuristic** caching.
- Reload and hard reload behave differently from normal navigation. Test with a link.
- A response to a request with `Authorization` is not shared unless you allow it explicitly (`public`, `s-maxage` or `must-revalidate`).
- `max-age` counts from when the **origin** made the response, so `Age` is subtracted.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
