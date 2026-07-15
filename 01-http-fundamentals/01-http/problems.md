# HTTP — Challenge Problems

Harder, open-ended problems. No full solutions — these are for real practice. Hints included.

## 1. Build `mini-httpbin`
Recreate a subset of [httpbin.org](https://httpbin.org):
- `ANY /inspect` → JSON of method, path, query, headers, body
- `GET /status/:code` → respond with that status
- `GET /delay/:n` → respond after N seconds (cap 10)
- `GET /headers` → request headers as JSON
- `POST /echo` → echo body with same `Content-Type`
- Log `METHOD path -> status (Nms)`; reject bodies > 10 KB with `413`

**Stretch:** add `ETag` + `304` on `/`, and gzip when `Accept-Encoding: gzip`.
_Starter in [code/httpeek.ts](code/httpeek.ts)._

## 2. Raw-socket HTTP client
Write an HTTP/1.1 client using **`net.Socket`** only — no `http.request`, no `fetch`.
- Open a TCP socket to `example.com:80`
- Write a valid raw GET request
- Read the response, split headers from body on the blank line
- Parse the status code and `Content-Length`

**Hint:** buffer incoming data until you've seen `\r\n\r\n`, then read exactly `Content-Length` more bytes.

## 3. Measure the cost of no keep-alive
Benchmark 1000 requests with `Connection: close` vs keep-alive.
- Quantify the difference in total time and connections opened.
- Explain the result in terms of TCP handshakes saved.

**Hint:** use `autocannon` or a loop with a shared `http.Agent({ keepAlive: true })`.

## 4. Reproduce & fix head-of-line blocking
- Create a server with `/slow` (3s) and `/fast` (instant).
- Fire both over a **single HTTP/1.1 connection** and show `/fast` blocked.
- Then serve over HTTP/2 (`http2` module + TLS) and show they run concurrently.

**Hint:** browsers open multiple connections and hide this — use `curl --next` on one connection or a single-socket client to see it clearly.

## 5. Tiny reverse proxy
Write a server on `:8080` that forwards every request to `http://localhost:3000`, copies status/headers/body back, and adds an `X-Proxied-By: mine` header.

**Hint:** pipe the incoming request stream into an outgoing `http.request`, then pipe its response back into `res`.
