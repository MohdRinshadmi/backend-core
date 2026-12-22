# Request Headers — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Explore

**1.** The browser sends many more: `Accept-Language`, `Sec-Fetch-*`, `Referer`, cookies. `rawHeaders` keeps the sender's spelling and order.

**2.** `req.headers["x-test"] === "1, 2"`.

**3.** It is `ada:secret`. Base64 is not encryption, so Basic auth is acceptable only over HTTPS.

**4.** The header is dropped. These are forbidden header names for scripts.

## B. Build

**5.** `if (!type) return res.writeHead(406).end();`

**6.**

```ts
const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
if (!token) return res.writeHead(401, { "WWW-Authenticate": "Bearer" }).end();
```

**7.** `clientIp(req.headers["x-forwarded-for"], req.socket.remoteAddress, 1)`. Take the header as a string; Node joins duplicates for this one.

**8.** `const { authorization, cookie, ...safe } = req.headers;` and log `safe`. An allow-list of headers to log is safer still.

## C. Reason

**9.** Send a different fake value with each request. The server sees a new "client" every time.

**10.** The attacker requests a reset for the victim with `Host: evil.com`. The victim gets a genuine email with a link to evil.com, clicks, and the token leaks. Use a configured base URL.

**11.** Any non-browser client can send any `Referer`.
