# Topic 07 — CDNs

> A CDN is a worldwide network of caching proxies. It answers users from a nearby city, and your server sees only what the CDN could not answer.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

A publisher prints a newspaper **in one city**. If each reader ordered directly from the printing house, the post would take days, and the printers would do nothing but pack parcels.

So there are **kiosks** in every town (edges). The kiosk gets one parcel and sells hundreds of copies. Between printer and kiosks stands a **regional warehouse** (the origin shield), so the printer sends only one lorry.

Two things to remember. Your **personal letters** do not belong in the kiosk (`private`). And when an article is wrong, somebody must call every kiosk to have the old copies removed (**purge**).

## How it works

```
User in Kochi ─► edge in Chennai ─ hit → 10 ms
                      └ miss ─► regional shield ─ miss ─► your origin in Virginia → 250 ms
```

Users are sent to a near location by DNS or **anycast**, where many sites announce the same IP and the network picks the closest.

An **origin shield** is one middle layer that all edges ask first, so 300 edges missing at once produce one origin request.

## What you gain even on a miss

TLS ends near the user, so the slow handshakes are short. The CDN then uses warm, pooled connections to your origin. Dynamic, uncacheable pages get faster too. You also gain DDoS absorption, HTTP/3, compression and image resizing.

## Controlling it

```
Cache-Control: public, max-age=60, s-maxage=3600, stale-while-revalidate=60
               └ browsers: 1 min  └ CDN: 1 hour
```

**The cache key** is usually host, path and query. Two tasks:

- *Remove* what does not change the response. `?utm_source=…` creates endless copies of one page.
- *Include* what does, such as language or device, but normalised into a few values.

**Purge** by URL, tag or everything. A full purge sends all traffic to your origin, so think first.

## Personalised pages

Serve one cached shell and load the personal parts from an uncached API call. Or run small functions at the edge to combine them.

## Security

- **Protect the origin.** If attackers learn its IP, they bypass the CDN. Accept only the CDN's addresses, or require a secret header or mTLS.
- **Never cache `Set-Cookie`** or authenticated pages in a shared cache. Set `private` or `no-store`, and check with two different accounts.
- **Signed URLs** give temporary access to private files.

## In production

- Watch the **byte hit ratio** and the **request hit ratio**. Large video files dominate the first, small API calls the second.
- Your site's availability now includes the CDN's. Know how to bypass it.
- Debug with the headers: `curl -sI URL | grep -i -E 'cache|age'`.

## Common mistakes

- Caching pages of logged-in users.
- Purging everything on each deploy, which sends all traffic to the origin.
- Deleting old hashed files during a deploy, while cached HTML still refers to them.
- Using `Vary: Cookie` or `Vary: User-Agent`.
- Leaving the origin open to the internet.

## Advantages and disadvantages

**Advantages**

- Answers from nearby, everywhere in the world.
- The origin sees a small part of the traffic, and attacks are absorbed.
- Even uncached pages are faster, thanks to warm connections.

**Disadvantages**

- One more company between you and your users.
- Wrong caching rules show old pages, or other people's data.
- Debugging has an extra layer.

## When to use it, and when not

**Use it when**

- Static files, images, video, public pages and public API responses.
- Users far from your server.

**Avoid it when**

- Personal responses in the shared cache.
- A purely internal application in one building.

## Interview questions

**Your hit rate is 30%. Where do you look?** Query strings in the key, cookies on static files, short `s-maxage`, `Vary` on a high-variety header, and a long tail of rare content.

**Can you cache an API at the CDN?** Yes: public GETs, even for 5 seconds. At 1,000 requests per second, 5 seconds of caching turns 5,000 requests into one per edge.

## Exercises

1. Compare `curl -sI` twice on a large site. Find the hit marker and `Age`.
2. After a deploy, some users see a broken page: new HTML, missing old JS. Why?

<details><summary>Answers</summary>

1. The header name differs by CDN, for example `cf-cache-status` or `x-cache`.
2. Cached old HTML refers to old hashed files that the deploy deleted. Keep previous assets for a few weeks.
</details>

## Summary

A CDN answers from a nearby edge and asks your server only on a miss. Control it with `s-maxage`, a clean cache key and tags for purging. Never let personal responses into it, protect the origin against direct access, and watch the hit ratio.

## Quiz

1. Which directive sets the lifetime for CDNs only?
2. What does an origin shield do?
3. Why remove `utm_source` from the cache key?
4. Which responses must never enter a shared cache?
5. Why hide the origin's address?

<details><summary>Quiz answers</summary>

1. `s-maxage`.
2. It gathers misses from all edges into one request to the origin.
3. It creates many copies of the same page.
4. Personal ones, and those with `Set-Cookie`.
5. Attackers could go around the CDN.

</details>

## Runnable code

- [code/edge.ts](code/edge.ts): Edges and a shield in front of an origin: clean keys, collapsed misses, private responses, stale-while-revalidate and purge by tag

---

← [Eviction Policies](../06-eviction-policies/) · [Memcached vs Redis](../08-memcached-vs-redis/) →
