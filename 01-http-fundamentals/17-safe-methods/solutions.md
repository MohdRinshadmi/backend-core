# Safe Methods — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Judge

**1.** Safe; safe, since the counter is incidental; not safe; safe.

**2.** Logging, analytics, caching and last-seen times are acceptable. Anything the user would call an action is not.

**3.** Not by ordinary HTTP caches. CORS preflight results are cached separately, controlled by `Access-Control-Max-Age`.

## B. Build

**4.** The crawler adds an item, though nobody wanted to buy one.

**5.** Use a form with a POST button styled as a link. It also works without JavaScript.

**6.**

```ts
if (!SAFE.has(req.method!) && req.headers.origin && req.headers.origin !== SELF)
  return res.writeHead(403).end();
```
`Sec-Fetch-Site: cross-site` is another good signal in modern browsers.

**7.** A user reads just after writing and the replica is behind. Send that user to the primary for a few seconds after a write.

## C. Reason

**8.** Their mail scanner opens each link, which uses up the single-use token. Consume the token only on POST.

**9.** The API. A URL that deletes data must not respond to GET.

**10.** Safety is about what the client **requests**. Incidental effects are the server's own decision and responsibility.
