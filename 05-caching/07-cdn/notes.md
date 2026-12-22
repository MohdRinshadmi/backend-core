# CDNs — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Cache close to the user. Everything depends on the cache key and the headers.

## Path of a request
DNS/anycast → edge → (miss) shield → (miss) origin → stored on the way back

## A good cache key
- **In**: host, path, parameters that change the page, normalised language or device.
- **Out**: tracking parameters, cookies, the full `User-Agent`.

## Three ways to publish a change
1. New file name (hash): best for assets. No purge needed.
2. Purge by tag: best for pages and API responses.
3. Short `s-maxage` + `stale-while-revalidate`: no work at all, slightly old.

## Protecting the origin
Allow only the CDN's addresses, or authenticated origin pulls (mTLS), or no public address at all (a tunnel).

## What trips people up
- `Vary: User-Agent` or `Vary: Cookie`: practically no hits.
- Purging the edges before the shield: they refill with the old version.
- The CDN ignoring your headers because a rule in its dashboard overrides them.
- Caching a 404 for a file that is uploaded a second later.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
