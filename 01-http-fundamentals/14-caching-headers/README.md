# Topic 14 — Caching Headers

> `Cache-Control` tells browsers and CDNs whether they may keep a response, for how long, and who may share it.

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

Caching headers are the **date printed on milk**.

- `max-age=7 days`: use it without thinking until then.
- `no-cache`: keep it in the fridge, but smell it every time before drinking (ask the server).
- `no-store`: do not keep it at all.
- `private`: your fridge only, not the shared office one.
- `stale-while-revalidate`: one day over is fine for this coffee, while someone goes to buy more.
- `immutable`: honey. It will not go off, so stop checking.

## Two ideas

- **Freshness**: while fresh, use the copy without asking. Zero network.
- **Validation**: once stale, ask "has it changed?" and perhaps get a tiny `304` (Topic 15).

```
Request ─► copy in cache? ── no ──► fetch from origin
              │ yes
              ▼
           still fresh? ── yes ──► use it (no request at all)
              │ no
              ▼
           revalidate with ETag ─► 304: reuse   /   200: replace
```

## Directives

| Directive | Meaning |
|---|---|
| `max-age=60` | Fresh for 60 seconds |
| `s-maxage=600` | Same, for shared caches only; overrides `max-age` there |
| `public` | Any cache may store it |
| `private` | Only the user's browser may store it |
| `no-store` | Never write it down |
| `no-cache` | Store it, but **revalidate every time** |
| `must-revalidate` | Never serve stale, even if the origin is down |
| `immutable` | It will never change; do not revalidate on reload |
| `stale-while-revalidate=30` | Serve stale for 30 s while refreshing in the background |
| `stale-if-error=86400` | Serve stale if the origin is failing |

`no-cache` does **not** mean "do not cache". That is `no-store`.

## Recipes

| Content | Header |
|---|---|
| Hashed assets, `app.3f9a1c.js` | `public, max-age=31536000, immutable` |
| HTML page | `no-cache` with an ETag |
| Public API, slight staleness fine | `public, max-age=30, s-maxage=300, stale-while-revalidate=60` |
| A user's own data | `private, no-cache` |
| Bank statement, tokens | `no-store` |

The first two work together. HTML is always revalidated and points at hashed filenames. Change the code and the filename changes, so assets can be cached for a year and never be stale. This is **cache busting**.

## Code

```ts
import http from "node:http";
http.createServer((req, res) => {
  if (/\.[0-9a-f]{6,}\.(js|css|woff2)$/.test(req.url!))
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  else if (req.url!.startsWith("/api/me"))
    res.setHeader("Cache-Control", "private, no-cache");
  else
    res.setHeader("Cache-Control", "no-cache");
  res.end("…");
}).listen(3000);
```

## In production

- With no `Cache-Control`, caches may **guess** a lifetime from `Last-Modified`. Always be explicit.
- You cannot recall a response from browsers. A wrong one-year `max-age` on `index.html` is very hard to undo. You can purge a CDN, so prefer a short `max-age` with a long `s-maxage`.
- `Age` shows how long a shared cache has held the response. Most CDNs add a hit/miss header too.

## Security

- **Leaking private data:** a personalised page without `private` can be cached by a CDN and shown to the next visitor. This has caused real breaches.
- **Cache poisoning:** if an unkeyed header such as `X-Forwarded-Host` alters the body, an attacker can store a malicious version for everyone. Do not let unkeyed input affect output.
- **Cache deception:** `/account/x.css` returns the account page while the CDN caches it because of the extension. Cache by response header, not by URL suffix.

## Common mistakes

- Using `no-cache` when you mean `no-store`.
- A long `max-age` on HTML, which keeps users on an old version of the site.
- Forgetting `Vary` when the response depends on a request header, so one visitor receives another's language.
- Caching error pages: a brief 500 or 404 stays visible long after the fix.

## Advantages and disadvantages

**Advantages**

- The fastest request is the one never made.
- Reduces load and cost, and helps you survive traffic spikes.
- `stale-if-error` can keep a site visible while the origin is down.

**Disadvantages**

- You cannot recall a copy from someone's browser.
- Mistakes are serious: outdated pages, or one user's data shown to another.

## When to use it, and when not

**Use it when**

- Static assets: for a year, with hashed names.
- Public content: at the CDN, even for a few seconds.

**Avoid it when**

- Personal or sensitive responses in shared caches.
- Responses to state-changing methods.

## Interview questions

**How do you cache for a year and still deploy hourly?** Content-hashed filenames, with HTML that is revalidated.

**What is `stale-while-revalidate` good for?** Users never wait for a refresh. The price is that one of them sees slightly old data.

## Exercises

1. Choose headers for: a logo at `/logo.png`; a stock price; a password-reset page.
2. A user logs out, presses Back, and sees their account page. Why, and what is the fix?

<details><summary>Answers</summary>

1. `public, max-age=86400` with an ETag; `no-cache` or a `max-age` of a second or two; `no-store`.
2. The browser restored a stored page. Send `Cache-Control: no-store` on sensitive pages.
</details>

## Summary

`Cache-Control` decides whether a response may be stored, by whom, and how long it is fresh. After that, the client revalidates. Hash asset filenames and cache them for a year; revalidate HTML each time; mark personal data `private` or `no-store`. Set the header explicitly on every response.

## Quiz

1. Which directive forbids storing?
2. Does `no-cache` mean "do not store"?
3. Which directive applies only to shared caches?
4. How do you cache an asset for a year and still update it?
5. What does `Age: 120` mean?

<details><summary>Quiz answers</summary>

1. `no-store`.
2. No. It means "revalidate before each use".
3. `s-maxage`.
4. Put a content hash in the filename.
5. A shared cache has held this response for 120 seconds.

</details>

## Runnable code

- [code/browser-cache.ts](code/browser-cache.ts): A toy browser cache and shared cache that obey Cache-Control, including the leak caused by a missing private

---

← [Compression](../13-compression/) · [ETags](../15-etags/) →
