# Topic 01 — HTTP (HyperText Transfer Protocol)

> Module 01 · Topic 01. The foundation of the entire web. Everything else in this course rides on top of what you learn here.

### 📂 Files in this folder
| File | Purpose |
|------|---------|
| **README.md** (this) | Full lesson — all 32 sections |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 33 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | Interview Q&A (basic → advanced) |
| [resources.md](resources.md) | Specs, docs, tools, links |
| [code/](code/) | Runnable Node/TS examples (tested ✅) |

---

## 1. What it is

**HTTP is a text-based, request–response protocol that lets a client ask a server for a resource and receive an answer.**

Break that sentence down, because every word matters:

- **Protocol** — an agreed set of rules for how two programs talk. Like two people agreeing to speak English before a conversation, a client and server agree to speak HTTP.
- **Request–response** — the client always speaks first (a *request*); the server always answers once (a *response*). The server never speaks unprompted in classic HTTP. This is called a **client-driven** or **pull** model.
- **Text-based** (through HTTP/1.1) — the messages are human-readable ASCII. You can literally type an HTTP request by hand into a socket. (HTTP/2 and HTTP/3 make it binary for speed — more later.)
- **Stateless** — the server remembers nothing about you between requests by default. Each request stands alone. (Cookies/sessions are how we *add* state on top — Topics 10–11.)
- **Resource** — anything addressable by a URL: an HTML page, a JSON object, an image, a video chunk, an API endpoint.

In one line: **HTTP is how a browser (or app, or another server) fetches and sends data over the web.**

---

## 2. Why it exists

Before HTTP, moving a document between two computers meant using low-level tools (raw TCP sockets, FTP, Gopher, custom protocols) where **the two sides had to pre-agree on everything**: how big the file was, what format, when it ended, what to do on error. There was no universal, self-describing way to say *"give me the document at this address, and tell me what type it is and whether it worked."*

HTTP exists to provide **one universal, simple, self-describing conversation format** for requesting and delivering resources across any network, between any client and any server, written in any language.

Its genius is **uniformity**: a Python client can talk to a Go server, a Java app can call a Rust API, and a browser can hit all of them — because they all speak the same request/response grammar.

---

## 3. What problem it solves

| Problem before HTTP | How HTTP solves it |
|---|---|
| No standard "fetch this document" verb | `GET /path` — one universal request line |
| Client couldn't tell what format it got back | `Content-Type: text/html` header describes the payload |
| No standard way to signal success/failure | Status codes: `200 OK`, `404 Not Found`, `500 Error` |
| Every protocol was app-specific | HTTP is generic — works for pages, APIs, files, streams |
| Hard to add features without breaking old clients | Headers are extensible; unknown headers are ignored |
| Couldn't link documents together | URLs + hypertext = the "web" of linked resources |

The core problem: **interoperability at internet scale.** Millions of independently-written clients and servers must interoperate without ever coordinating directly. HTTP is the contract that makes that possible.

---

## 4. History

| Year | Version | What changed |
|------|---------|--------------|
| 1989–91 | **HTTP/0.9** | Tim Berners-Lee at CERN. One line: `GET /page`. No headers, no status codes, only HTML. That's it. |
| 1996 | **HTTP/1.0** | Added headers, status codes, `POST`, content types, versions. Each request opened a **new TCP connection** (slow). |
| 1997/99 | **HTTP/1.1** | The workhorse for 20+ years. Added **persistent connections** (keep-alive), **chunked transfer**, **Host header** (many sites per IP), caching controls, `PUT`/`DELETE`/`OPTIONS`. |
| 2015 | **HTTP/2** | Binary framing, **multiplexing** (many requests over one connection), header compression (HPACK), server push. Fixed "head-of-line blocking" at the HTTP layer. |
| 2022 | **HTTP/3** | Runs over **QUIC (UDP)** instead of TCP. Removes TCP-level head-of-line blocking, faster connection setup, better on flaky mobile networks. |

**Key insight:** the *semantics* (methods, status codes, headers) barely changed from 1.1 → 2 → 3. What changed is the **transport/wire format** underneath. Learn 1.1 semantics deeply and you understand all of HTTP.

---

## 5. How it works internally

HTTP is an **application-layer** protocol. It sits on top of a stack:

```
┌─────────────────────────────────┐
│  HTTP        (your request)      │  ← Application layer (what you write)
├─────────────────────────────────┤
│  TLS         (encryption)        │  ← Only for HTTPS (Topic 02)
├─────────────────────────────────┤
│  TCP         (reliable stream)   │  ← Transport: ordered, guaranteed bytes
├─────────────────────────────────┤
│  IP          (routing/addresses) │  ← Network: get packets to the host
├─────────────────────────────────┤
│  Ethernet/WiFi (physical link)   │  ← Link: actual signals on the wire
└─────────────────────────────────┘
```

HTTP itself doesn't move bytes across the world — **TCP** does that (reliable, in-order delivery), and **IP** routes packets to the right machine. HTTP just defines the **text you send inside** that reliable pipe.

### Anatomy of an HTTP request

```
GET /users/42?verbose=true HTTP/1.1      ← request line: METHOD  PATH+QUERY  VERSION
Host: api.example.com                    ← headers: key: value pairs
User-Agent: curl/8.4.0
Accept: application/json
Authorization: Bearer eyJhbGc...
                                         ← BLANK LINE separates headers from body
{ "note": "optional request body here" } ← body (only for POST/PUT/PATCH etc.)
```

### Anatomy of an HTTP response

```
HTTP/1.1 200 OK                          ← status line: VERSION  CODE  REASON
Content-Type: application/json           ← headers
Content-Length: 51
Cache-Control: max-age=60
                                         ← BLANK LINE
{ "id": 42, "name": "Ada", "active": 1 } ← body
```

The rules of the grammar:
- Lines end with `\r\n` (carriage return + line feed).
- A **blank line** (`\r\n\r\n`) marks the end of the headers and the start of the body.
- The server knows where the body ends via `Content-Length` **or** chunked encoding (`Transfer-Encoding: chunked`).

That's the whole protocol at its core. Everything else is headers and conventions.

---

## 6. Step-by-step execution flow

What happens when you open `https://api.example.com/users/42`:

1. **DNS resolution** — `api.example.com` → IP address `93.184.216.34` (a phonebook lookup).
2. **TCP handshake** — client and server do a 3-way handshake (`SYN` → `SYN-ACK` → `ACK`) to open a reliable connection on port 443 (or 80 for plain HTTP).
3. **TLS handshake** *(HTTPS only)* — negotiate encryption keys, verify the server's certificate. (Full detail in Topic 02.)
4. **Send request** — client writes the request bytes (`GET /users/42 HTTP/1.1\r\nHost: ...\r\n\r\n`) into the socket.
5. **Server processing** — the server's HTTP software (Nginx, Node, etc.) parses the request, routes it, runs your handler, queries a DB, builds a response.
6. **Send response** — server writes back the status line, headers, blank line, body.
7. **Client reads response** — parses status code, reads headers, then reads exactly `Content-Length` bytes of body.
8. **Connection reuse or close** — with keep-alive (default in 1.1), the TCP connection stays open for the next request (Topic 12). Otherwise it closes.

```
Client                          Server
  │  ── DNS lookup ──────────►  (resolver)
  │  ── TCP SYN ─────────────►
  │  ◄──────── SYN-ACK ───────
  │  ── ACK ─────────────────►   connection open
  │  ── GET /users/42 ───────►
  │                              parse → route → DB → build
  │  ◄──── 200 OK + JSON ─────
  │        (reuse or close)
```

---

## 7. Real-world analogy

**HTTP is like ordering by mail-order catalog.**

- You (client) mail a **request card** to the warehouse: *"Send me item #42, and I'd prefer it in the 'JSON' format"* (your headers).
- The warehouse (server) never writes to you unless you ask — it only responds to cards you send (request–response, stateless).
- You get back a **package** with a **shipping label on top** (status: "200 — Delivered OK", or "404 — Item not found") and the **contents inside** (the body).
- The label also says what's inside and how heavy it is (`Content-Type`, `Content-Length`).
- The warehouse has **no memory** of your last order. If you want them to "remember" you, you enclose a **membership card number** with every order (that's a cookie — Topic 10).

---

## 8. Syntax

**Request line:** `METHOD SP request-target SP HTTP-version CRLF`
**Header:** `field-name: field-value CRLF`
**Status line:** `HTTP-version SP status-code SP reason-phrase CRLF`

A minimal valid HTTP/1.1 request needs only a method, a target, and a `Host` header:

```
GET / HTTP/1.1
Host: example.com

```

---

## 9. Code examples

### 9.1 Talk HTTP by hand (see the raw protocol)

```bash
# Open a raw TCP connection and type HTTP yourself:
printf 'GET / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n' \
  | nc example.com 80
```

Or with curl, show everything (`-v` = verbose, `>` sent, `<` received):

```bash
curl -v https://api.github.com/zen
```

### 9.2 A minimal HTTP server in raw Node.js (no framework)

```ts
// server.ts — run with: npx tsx server.ts
import http from "node:http";

const server = http.createServer((req, res) => {
  // req = incoming request; res = the response we build.
  console.log(`${req.method} ${req.url}`); // e.g. "GET /users/42"

  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok" }));
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not Found" }));
});

server.listen(3000, () => console.log("Listening on http://localhost:3000"));
```

Test it:
```bash
curl -i http://localhost:3000/health    # -i shows response headers too
# HTTP/1.1 200 OK
# Content-Type: application/json
# { "status": "ok" }
```

### 9.3 The same server, reading a request body

```ts
import http from "node:http";

const server = http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/echo") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));   // body arrives in chunks
    req.on("end", () => {                          // "end" = full body received
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ youSent: body }));
    });
    return;
  }
  res.writeHead(405).end("Method Not Allowed");    // 405 = wrong method
});

server.listen(3000);
```

### 9.4 An HTTP client in Node

```ts
// Modern fetch is built into Node 18+
const res = await fetch("https://api.github.com/zen");
console.log(res.status);                    // 200
console.log(res.headers.get("content-type"));
console.log(await res.text());              // body as string
```

---

## 10. Production examples

- **Nginx / Envoy** sit in front of app servers, terminating TLS and speaking HTTP/1.1, HTTP/2, and HTTP/3 to clients while proxying plain HTTP to your backend.
- **REST APIs** (Stripe, GitHub, Twilio) are *entirely* HTTP: `POST /v1/charges`, `GET /repos/{owner}/{repo}`.
- **Health checks** — Kubernetes pings `GET /healthz` on every pod every few seconds; a non-200 removes the pod from rotation (Module 14).
- **CDNs** (Cloudflare, Fastly) cache HTTP responses at the edge based on HTTP caching headers (Topic 14).

---

## 11. Company use cases

- **Google** — pioneered **SPDY** (2009), the experimental protocol that became **HTTP/2**, to shave latency off billions of searches. Also pushed **QUIC → HTTP/3**.
- **Netflix** — serves video as sequences of HTTP `GET` requests for small segments (adaptive bitrate streaming over HTTP), so it rides on ordinary CDN and caching infrastructure.
- **Amazon** — famously measured that **+100ms latency ≈ −1% sales**, driving obsessive HTTP/connection optimization; S3 is an HTTP API (`GET`/`PUT` objects).
- **Uber** — mobile apps talk to backend services over HTTP/2 through an API gateway; internal services increasingly use gRPC (HTTP/2-based — Module 03).
- **Stripe** — its entire product *is* an HTTP REST API; idempotency keys (Topic 16) make `POST /charges` safely retryable.

---

## 12. Advantages

- **Universal & interoperable** — every language, platform, and device speaks it.
- **Simple to learn and debug** — human-readable (in 1.1); you can read it in a terminal.
- **Stateless → scalable** — any server can handle any request; easy to load-balance and scale horizontally (Module 07).
- **Extensible** — add new headers without breaking old clients (unknown headers are ignored).
- **Rich ecosystem** — caches, proxies, gateways, CDNs, tools (curl, Postman) all built around it.
- **Firewall-friendly** — ports 80/443 are open everywhere.

---

## 13. Disadvantages

- **Statelessness costs work** — you must re-send auth/context every request (cookies, tokens).
- **Request–response only (classic)** — the server can't push unprompted; real-time needs WebSockets/SSE (Module 03).
- **Header overhead** — HTTP/1.1 repeats verbose text headers on every request (HTTP/2 HPACK fixes this).
- **Head-of-line blocking** — in HTTP/1.1, one slow response blocks the connection; even HTTP/2 suffers it at the TCP layer (HTTP/3 fixes it).
- **Plain HTTP is insecure** — no encryption; always use HTTPS in production (Topic 02).

---

## 14. Performance impact

- **Connection setup is expensive.** TCP handshake = 1 round trip; TLS adds 1–2 more. On high-latency links this dominates. → **Reuse connections** (keep-alive, Topic 12) and use HTTP/2 multiplexing.
- **Number of round trips matters more than bandwidth** for small requests. Batch where possible; avoid chatty request patterns.
- **Header size** adds up at scale — HTTP/2 header compression is a real win for API-heavy apps.
- **Compression** (`gzip`/`br`, Topic 13) can cut text payloads 70–90%.
- **Caching** (Topics 14–15) turns many requests into cheap `304 Not Modified` or eliminates them entirely — the single biggest performance lever.

Rule of thumb: **the fastest request is the one you never make** (cache), and the second fastest reuses an already-open connection.

---

## 15. Security considerations

- **Use HTTPS everywhere.** Plain HTTP is readable and modifiable by anyone on the network path (Topic 02).
- **Never trust the client.** Any header, method, body, or cookie can be forged. Validate everything server-side (Module 08).
- **Headers carry attack surface** — `Host` header injection, oversized headers (DoS), header smuggling between proxies.
- **Method matters for safety** — `GET` must never change state (Topics 16–17), or you enable CSRF and cache poisoning.
- **Leaky responses** — don't return stack traces or internal details in error bodies.
- **Sensitive data in URLs** is dangerous — query strings land in logs, browser history, and `Referer` headers. Put secrets in headers or bodies, never the URL.

---

## 16. Scalability considerations

- **Statelessness is your friend** — because a server holds no session state, you can add servers behind a load balancer freely (Module 07). Keep it that way: push state to a shared store (Redis/DB), not to server memory.
- **Connection limits** — each open connection consumes server resources. HTTP/2 multiplexing means fewer connections for the same work.
- **Idempotency** (Topic 16) lets clients safely retry on failure — essential for reliability at scale.
- **Caching layers** (browser → CDN → reverse proxy → app → DB) absorb load before it reaches your servers (Module 05).

---

## 17. Best practices

- ✅ Always use **HTTPS**; redirect HTTP→HTTPS.
- ✅ Use the **correct method** for the semantics (GET reads, POST creates — Topic 03) and honor **safe/idempotent** rules (Topics 16–17).
- ✅ Return **accurate status codes** — don't `200 OK` an error (Topic 05).
- ✅ Set `Content-Type` correctly and always.
- ✅ Set sensible **caching headers** and **ETags** (Topics 14–15).
- ✅ Keep connections alive; enable compression.
- ✅ Validate and size-limit request bodies and headers.
- ✅ Never put secrets in URLs.

---

## 18. Common mistakes

- ❌ Using `GET` for actions that change data (breaks caching, enables CSRF).
- ❌ Returning `200 OK` with an `{"error": ...}` body — breaks clients and monitoring.
- ❌ Forgetting the blank line / correct `Content-Length` when writing raw HTTP.
- ❌ Assuming the server remembers you between requests (it doesn't — it's stateless).
- ❌ Trusting client-sent headers (`X-Forwarded-For`, `Host`) without validation.
- ❌ Putting API keys or tokens in the query string.
- ❌ Ignoring `Content-Type` and guessing the body format.

---

## 19. Debugging techniques

```bash
curl -v https://example.com          # -v: see request + response headers
curl -i https://example.com          # -i: include response headers in output
curl -X POST -d '{"a":1}' \
  -H 'Content-Type: application/json' https://api.example.com/x
curl -w '%{time_total}s\n' -o /dev/null -s https://example.com   # timing
```

- **Browser DevTools → Network tab** — every request, its headers, timing waterfall, status.
- **`nc` / `telnet`** — type HTTP by hand to see raw behavior.
- **Postman / Insomnia** (Module 03) — build and inspect requests visually.
- **`tcpdump` / Wireshark** — packet-level (needed for TLS/handshake issues).
- **Server access logs** — the method, path, status, and latency of every request.
- Common signals: `curl` hangs → server never sent blank line or wrong `Content-Length`; `301/302` loop → HTTP↔HTTPS redirect misconfig; `Connection: close` when you expected reuse.

---

## 20. Interview questions

**Basic**
1. What does "HTTP is stateless" mean, and why is it useful?
2. Name the parts of an HTTP request and response.
3. What separates the headers from the body in an HTTP message?
4. What is the difference between HTTP and HTTPS (one sentence)?
5. What layer does HTTP sit on, and what does TCP do for it?

**Intermediate**
6. Why does HTTP/1.1 default to persistent connections? What problem did that solve?
7. What is head-of-line blocking, and how does HTTP/2 address it? Does it fully solve it?
8. How does a server know where an HTTP body ends?
9. Why is putting a token in the URL query string a security risk?
10. What changed between HTTP/1.1, HTTP/2, and HTTP/3 — and what stayed the same?

**Advanced**
11. HTTP/2 fixed application-layer head-of-line blocking but not transport-layer. Explain and say how HTTP/3 fixes it.
12. Walk through every round trip from typing a URL to receiving the first byte of the response body over HTTPS.
13. How would you design an HTTP API to be safely retryable under network failures?
14. What is HTTP request smuggling and what enables it?
15. Why is HTTP semantically the same across versions but wire-different, and why was that design choice important?

<details><summary>Answer sketches</summary>

1. Server keeps no per-client memory between requests; each request is self-contained → any server can handle any request → easy horizontal scaling.
7. HoL blocking: one slow message blocks others on the same connection. HTTP/2 multiplexes independent *streams* over one connection (fixes it at HTTP layer) but a lost TCP packet still stalls all streams (TCP-layer HoL). HTTP/3 over QUIC gives each stream independent delivery → fully fixed.
8. Via `Content-Length`, or `Transfer-Encoding: chunked` where each chunk is length-prefixed and a zero-length chunk ends it.
11. See 7. TCP delivers one ordered byte stream, so a dropped packet blocks everything above it; QUIC runs independent streams over UDP.
13. Idempotent methods + client-supplied idempotency keys so retries don't double-charge (Topic 16).
</details>

---

## 21. Exercises (30+, with solutions)

> Do them in order. Solutions are collapsed — try first.

**A. Reading the protocol**
1. Use `curl -v` on any site and label every `>` and `<` line as request-line, header, status-line, or body.
2. Hand-type a `GET /` request via `nc example.com 80`. Get a `200`.
3. Send a request with **no** `Host` header to an HTTP/1.1 server. What status do you get and why?
4. Find the `Content-Type` of `https://api.github.com/zen`. What is it, and does it match the body?
5. Identify which HTTP version `https://www.google.com` serves (hint: `curl -sI --http2`).

**B. Building a server (raw Node)**
6. Write a server that returns `200 {"pong":true}` on `GET /ping`.
7. Add a `404` JSON response for every other route.
8. Add `POST /echo` that returns the request body back.
9. Return the request's `User-Agent` header in the response body.
10. Add a route that returns different `Content-Type`s based on an `?format=json|text` query param.
11. Make `GET /slow` respond after a 3-second delay; observe it in DevTools timing.
12. Return `Content-Length` manually and verify with `curl -i`.
13. Stream a response body in 3 chunks 1 second apart (`res.write` × 3, then `res.end`).
14. Reject bodies larger than 1 KB with `413 Payload Too Large`.
15. Log method, path, status, and latency for every request.

**C. Status & methods**
16. Return the correct status for: created a resource, resource missing, wrong method, server crash.
17. Make a route that 301-redirects `/old` → `/new`. Verify curl follows it with `-L`.
18. Return `405` with an `Allow: GET, POST` header on unsupported methods.
19. Implement `OPTIONS /` returning the allowed methods.
20. Return `204 No Content` from a `DELETE` and confirm there's no body.

**D. Headers & content**
21. Echo back a custom request header `X-Trace-Id` in the response.
22. Add a `Cache-Control: max-age=60` header and observe browser behavior on reload.
23. Serve a small image file with the correct `Content-Type`.
24. Add a `Set-Cookie` header, then read it back on the next request (preview of Topic 10).
25. Compare response sizes with and without `Accept-Encoding: gzip` against a real site.

**E. Client-side**
26. Use `fetch` to call your `/ping` and print status + JSON.
27. Send a `POST` with a JSON body and correct `Content-Type` from `fetch`.
28. Read all response headers from a `fetch` call and print them.
29. Time 10 sequential requests vs 10 parallel requests to `/slow`. Explain the difference.
30. Make a request that times out after 500ms using `AbortController`.

**F. Stretch**
31. Write a tiny HTTP parser: given a raw request string, extract method, path, headers, body.
32. Serve the same content over HTTP/1.1 and observe keep-alive reuse with `curl -v` (two requests, one connection via `--next`).
33. Reproduce head-of-line blocking: one slow route blocking a fast one on HTTP/1.1 with a single connection.

<details><summary>Selected solutions</summary>

**#3** → `400 Bad Request`. HTTP/1.1 *requires* a `Host` header (one IP can host many sites; the server needs to know which one).

**#6–8**
```ts
import http from "node:http";
http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/ping")
    return res.writeHead(200, {"Content-Type":"application/json"}).end('{"pong":true}');
  if (req.method === "POST" && req.url === "/echo") {
    let b=""; req.on("data",c=>b+=c); req.on("end",()=>res.writeHead(200).end(b)); return;
  }
  res.writeHead(404, {"Content-Type":"application/json"}).end('{"error":"Not Found"}');
}).listen(3000);
```

**#14**
```ts
let b="", size=0;
req.on("data",c=>{ size+=c.length; if(size>1024){ res.writeHead(413).end("Too big"); req.destroy(); } else b+=c; });
```

**#18**
```ts
res.writeHead(405, { "Allow": "GET, POST" }).end();
```

**#20** → `res.writeHead(204).end();` — 204 means "success, nothing to send"; body must be empty.

**#29** → Sequential ≈ 10×3s = 30s (each waits for the last). Parallel ≈ 3s (all in flight at once, limited by browser's per-host connection cap, ~6 on HTTP/1.1). Demonstrates why round trips dominate and why HTTP/2 multiplexing matters.

**#31**
```ts
function parse(raw: string) {
  const [head, body=""] = raw.split("\r\n\r\n");
  const [reqLine, ...headerLines] = head.split("\r\n");
  const [method, path, version] = reqLine.split(" ");
  const headers = Object.fromEntries(
    headerLines.map(l => { const i=l.indexOf(":"); return [l.slice(0,i).toLowerCase(), l.slice(i+1).trim()]; })
  );
  return { method, path, version, headers, body };
}
```
</details>

---

## 22. Mini project — "HTTPeek": a request inspector

Build a small HTTP server (raw Node, no framework) that acts as a **request mirror + inspector**, like a local `httpbin`.

**Requirements**
- `GET /` → HTML page listing available routes.
- `ANY /inspect` → returns JSON echoing the request's method, path, query, all headers, and body.
- `GET /status/:code` → responds with that exact status code (e.g. `/status/404`).
- `GET /delay/:seconds` → responds after N seconds (cap at 10).
- `GET /headers` → returns just the request headers as JSON.
- `POST /echo` → returns the body with the same `Content-Type` it received.
- Log every request as `METHOD path -> status (Nms)`.
- Reject bodies > 10 KB with `413`.

**Stretch**
- Add `Cache-Control` + `ETag` to `/` and return `304` when the client sends `If-None-Match` (preview of Topics 14–15).
- Add gzip compression when the client sends `Accept-Encoding: gzip`.

**Success criteria:** you can drive the whole thing with `curl` and read raw HTTP with `-v`, and you understand every byte that crosses the wire.

---

## 23. Summary

HTTP is a **stateless, text-based, request–response protocol** for fetching and sending resources. The client always asks first; the server answers once. A message is a **start line + headers + blank line + optional body**. **TCP** carries the bytes reliably; **IP** routes them; HTTP defines the text inside. Semantics (methods, statuses, headers) are stable across HTTP/1.1 → 2 → 3; only the wire format got faster. Master this and every higher-level topic — REST, auth, caching, APIs — becomes a specialization of these same fundamentals.

---

## 24. Revision notes (read before an interview)

- Request = `METHOD path HTTP/ver` + headers + blank line + body.
- Response = `HTTP/ver code reason` + headers + blank line + body.
- Stateless: server remembers nothing between requests → scalable.
- Body end: `Content-Length` **or** chunked encoding.
- `Host` header is mandatory in 1.1.
- 1.1 = persistent connections; 2 = multiplexing + binary + HPACK; 3 = QUIC/UDP, no TCP HoL blocking.
- Fastest request = cached; next = reused connection.
- GET must be safe (no state change) & idempotent.

---

## 25. Cheat sheet

```
REQUEST                          RESPONSE
GET /path?q=1 HTTP/1.1           HTTP/1.1 200 OK
Host: host                       Content-Type: application/json
Accept: application/json         Content-Length: 20
<blank line>                     <blank line>
<optional body>                  <body>

Method   → GET POST PUT PATCH DELETE HEAD OPTIONS
Status   → 1xx info 2xx ok 3xx redirect 4xx client-err 5xx server-err
Versions → 1.1 (text, keep-alive) · 2 (binary, multiplex) · 3 (QUIC/UDP)

curl -v   see headers      curl -i  include resp headers
curl -L   follow redirects curl -X  method   -d body   -H header
```

---

## 26. Mind map

```
                              HTTP
        ┌───────────────┬──────┴───────┬────────────────┐
     WHAT            STRUCTURE       VERSIONS         PROPERTIES
  request/response  ┌──┴──┐      0.9→1.0→1.1        stateless
  text-based      request response  →2→3            client-driven
  on TCP/IP       line              (semantics       extensible
                  headers            stable,          cacheable
                  blank line         wire faster)
                  body
        │
   ┌────┴─────────────────────────────────────┐
 USED BY                                    LEADS TO
 browsers, APIs, CDNs, proxies,            HTTPS, methods, status codes,
 health checks, streaming                  headers, cookies, caching,
                                           REST, auth (whole course)
```

---

## 27. Quiz (10 Q — answers at bottom)

1. True/False: In classic HTTP the server can send a message without a request.
2. What character sequence ends a header line?
3. What two mechanisms tell a client where the body ends?
4. Which HTTP version introduced multiplexing?
5. Which transport protocol does HTTP/3 use?
6. Why is a `Host` header required in HTTP/1.1?
7. What status family is `4xx`?
8. Name one reason not to put a token in the URL.
9. What does "stateless" enable for scaling?
10. Which is faster: a cached response or a reused connection?

<details><summary>Answers</summary>
1. False. 2. `\r\n`. 3. `Content-Length` or chunked encoding. 4. HTTP/2. 5. QUIC (over UDP). 6. One IP hosts many sites; server must know which. 7. Client errors. 8. It leaks into logs/history/Referer. 9. Any server can serve any request → add servers freely. 10. Cached (no request at all).
</details>

---

## 28. Assignment

Write a **one-page explainer** (in your own words, no copy-paste) that could teach HTTP to a junior dev, and include:
1. A hand-drawn (or ASCII) diagram of a request/response.
2. A real `curl -v` transcript you captured, fully annotated.
3. Three real status codes you triggered and why.
4. One paragraph on why statelessness matters for scaling.

Submit as `assignment.md` in this folder.

---

## 29. Challenge problems

1. **Build `mini-httpbin`** (the mini project) but make it pass a subset of the real httpbin test suite.
2. **Write an HTTP/1.1 client from raw TCP sockets** (`net.Socket`) that sends a GET and parses the response *without* using `http.request` or `fetch`.
3. **Measure the cost of no-keep-alive**: benchmark 1000 requests with `Connection: close` vs keep-alive and quantify the difference.
4. **Simulate head-of-line blocking** and then show it disappearing when you split work across HTTP/2 streams.

---

## 30. Comparison with alternatives

| Protocol | vs HTTP |
|---|---|
| **WebSockets** (Module 03) | Full-duplex, server can push; use for real-time (chat, live updates). HTTP is request–response only. |
| **gRPC** (Module 03) | Binary, contract-first (Protobuf), rides on HTTP/2; great for internal service-to-service. HTTP/REST is better for public, browser-facing APIs. |
| **SSE** (Module 03) | One-way server→client stream over HTTP; simpler than WebSockets for push-only. |
| **GraphQL** (Module 03) | A query language *over* HTTP (usually one `POST /graphql`); solves over/under-fetching. Not a replacement for HTTP — it uses it. |
| **FTP** | File transfer only, stateful, two connections; obsolete for the web. |
| **MQTT / AMQP** | Pub/sub messaging for IoT/queues (Module 06); not request–response document fetching. |

**Takeaway:** HTTP is the default for client↔server resource exchange. Reach for the others only when you need push (WS/SSE), strict internal contracts (gRPC), or flexible querying (GraphQL) — and most of those still run *on* HTTP.

---

## 31. When to use HTTP

- ✅ Public APIs and browser-facing services.
- ✅ Request–response interactions (fetch data, submit a form, CRUD).
- ✅ Anything that benefits from caching, proxies, CDNs, and broad tooling.
- ✅ Stateless, horizontally-scalable services.

## 32. When NOT to use HTTP

- ❌ True real-time, low-latency, bidirectional streams (chat, games, live cursors) → **WebSockets**.
- ❌ Server-initiated push where the client can't poll → **SSE / WebSockets**.
- ❌ High-throughput internal RPC with strict schemas → **gRPC**.
- ❌ Fire-and-forget async messaging / event fan-out → **message queues / Kafka** (Module 06).

---

### ✅ Topic complete

**Next up:** `02 — HTTPS` (how HTTP gets encrypted: TLS, certificates, the handshake).
Say **"next"** to unlock it, or ask any question about HTTP first.
