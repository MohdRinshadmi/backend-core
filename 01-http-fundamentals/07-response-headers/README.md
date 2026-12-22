# Topic 07 — Response Headers

> The server's instructions to browsers, caches and clients: what this is, how long to keep it, and what is allowed.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 11 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

Response headers are the **label on a food package**. The label says what it is (`Content-Type`), how much there is (`Content-Length`), how long it stays fresh (`Cache-Control`), which batch it came from (`ETag`), and warnings: "keep refrigerated", "not for children" (`Strict-Transport-Security`, `Content-Security-Policy`).

The label does not change the food. It tells the person holding it how to behave, and a careful shopper (the browser) follows it.

## By purpose

| Purpose | Headers |
|---|---|
| Describe the body | `Content-Type`, `Content-Length`, `Content-Encoding`, `Content-Language` |
| Download behaviour | `Content-Disposition: attachment; filename="report.pdf"` |
| Caching | `Cache-Control`, `ETag`, `Last-Modified`, `Vary`, `Age` (Topics 14, 15) |
| Navigation | `Location` (with 201 and 3xx) |
| State | `Set-Cookie` (Topic 10) |
| Flow control | `Retry-After`, `RateLimit-*` |
| Cross-origin | `Access-Control-Allow-*` (Module 08) |
| Security | see below |
| Diagnostics | `X-Request-Id`, `Server-Timing` |

## Security headers

```
Strict-Transport-Security: max-age=31536000; includeSubDomains   only HTTPS from now on
Content-Security-Policy: default-src 'self'                      where scripts, images… may load from
X-Content-Type-Options: nosniff                                  believe Content-Type, do not guess
Content-Security-Policy: frame-ancestors 'none'                  no framing (clickjacking)
Referrer-Policy: strict-origin-when-cross-origin                 do not leak full URLs
Permissions-Policy: camera=(), microphone=()                     switch off unused features
```

The two CSP lines are normally one header: `default-src 'self'; frame-ancestors 'none'`.

## `Vary`: the header people forget

A shared cache keys responses by URL. If the body also depends on a request header, the cache must know:

```
Vary: Accept-Encoding      separate copies for gzip and br
Vary: Origin               needed when you echo back Access-Control-Allow-Origin
Vary: Cookie               effectively disables shared caching
```

Without it, one user's compressed, translated or personalised version can be served to someone else.

## Code

```ts
import http from "node:http";

http.createServer((req, res) => {
  const t0 = performance.now();
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'");

  const body = Buffer.from(JSON.stringify({ name: "വിദ്യ" }));      // encode before measuring
  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,                                  // bytes, not characters
    "Server-Timing": `app;dur=${(performance.now() - t0).toFixed(1)}`, // shows in DevTools
  });
  res.end(body);
}).listen(3000);
```

Headers go out **before** the body. After the first body byte you cannot change the status. A streaming handler that fails halfway can only destroy the connection so the client sees a broken response. HTTP **trailers** can carry late metadata, but support is patchy outside gRPC.

## In production

- Set security headers in one place: the proxy, or one middleware such as `helmet`.
- Remove `X-Powered-By` and version numbers in `Server`. It is not real protection, but there is no reason to advertise.
- Roll out CSP with `Content-Security-Policy-Report-Only` first, or you will break your own site.

## Common mistakes

- `Content-Length` from `string.length`. Any non-ASCII character makes it too small and truncates the body.
- Putting user input in a header. Newlines would inject extra headers; Node throws, older stacks did not.
- A user-supplied filename in `Content-Disposition` without encoding. Use `filename*=UTF-8''…` with percent-encoding.

## Advantages and disadvantages

**Advantages**

- One line can switch on strong browser protection or remove most of your traffic through caching.
- They can be added at a proxy without changing the application.

**Disadvantages**

- They are instructions, not enforcement. Non-browser clients ignore security headers.
- Wrong ones do damage: a bad `Cache-Control` leaks data, and a bad CSP breaks your site.

## When to use it, and when not

**Use it when**

- Send `Content-Type`, `Cache-Control` and `X-Content-Type-Options` on every response.
- Send CSP, HSTS and framing rules on HTML pages.

**Avoid it when**

- Do not put secrets or internal hostnames in them. They are public.
- Do not use them for data the client must process. Use the body.

## Interview questions

**What does `nosniff` prevent?** A browser deciding that an uploaded "image" looks like HTML or script and running it.

**Why does a streamed response use chunked encoding?** The total size is unknown when headers are sent, so `Content-Length` cannot be given.

## Exercises

1. Run `curl -I` on three sites and list the missing security headers.
2. Your API returns French or English by `Accept-Language`, behind a CDN. French users sometimes get English. Why?

<details><summary>Answers</summary>

1. Open-ended. CSP and Permissions-Policy are the most often missing.
2. `Vary: Accept-Language` is missing, so the CDN stores one copy. Better still, put the language in the URL, since raw `Accept-Language` values vary so much that the hit rate collapses.
</details>

## Summary

Response headers tell the client what the body is, how long to keep it, and what is permitted. They are sent before the body, so they cannot change later. `Content-Length` counts bytes, not characters. `Vary` prevents a shared cache from giving one user another's version.

## Quiz

1. Does `Content-Length` count characters?
2. Which header stops browsers guessing the type?
3. Which header makes a browser download instead of display?
4. What does `Vary: Accept-Encoding` tell a cache?
5. Can you change the status after the first body byte?

<details><summary>Quiz answers</summary>

1. No, bytes.
2. `X-Content-Type-Options: nosniff`.
3. `Content-Disposition: attachment`.
4. To keep a separate copy for each encoding.
5. No.

</details>

## Runnable code

- [code/response-headers.ts](code/response-headers.ts): The byte-length trap, security headers, why headers cannot change late, and a cache that ignores Vary

---

← [Request Headers](../06-request-headers/) · [Content Types](../08-content-types/) →
