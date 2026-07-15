# HTTP — Resources

Curated, high-signal references. Specs are the source of truth; the rest build intuition.

## Specifications (authoritative)
- **RFC 9110 — HTTP Semantics** (methods, status codes, headers) — the modern core spec.
- **RFC 9112 — HTTP/1.1** (message syntax on the wire).
- **RFC 9113 — HTTP/2**.
- **RFC 9114 — HTTP/3**; **RFC 9000 — QUIC**.
- **RFC 9111 — HTTP Caching** (relevant for Topics 14–15).

## Docs & guides
- **MDN Web Docs → HTTP** — the best readable reference: methods, status codes, headers, caching, CORS. (developer.mozilla.org/en-US/docs/Web/HTTP)
- **MDN "An overview of HTTP"** — great first read.
- **Google web.dev → Network reliability / HTTP/2 / HTTP/3** articles.
- **High Performance Browser Networking** by Ilya Grigorik (free online) — deep, excellent on TCP/TLS/HTTP performance.

## Tools
- **curl** — `man curl`; the everyday HTTP debugging tool.
- **httpbin.org** — request/response testing playground (you rebuild a mini version).
- **Postman / Insomnia** — GUI API clients (covered in Module 03).
- **Wireshark** — packet-level inspection when you need to see TCP/TLS.
- **Chrome/Firefox DevTools → Network** — timing waterfalls, headers, cache status.

## Practice / playgrounds
- `nc` / `telnet` to hand-type HTTP.
- Public read-only APIs to poke at: `api.github.com/zen`, `httpbin.org/*`.

## Videos / talks (search these)
- "HTTP/2 in 5 minutes" and "What is QUIC / HTTP/3" explainer talks.
- Any conference talk on "HTTP request smuggling" (PortSwigger research) for the security angle.

## Cross-references in this course
- Next: **02 — HTTPS** (TLS, certificates).
- **Topic 12** Keep-Alive · **Topic 13** Compression · **Topics 14–15** Caching & ETags · **Topic 16** Idempotency.
- **Module 03** REST/GraphQL/WebSockets/gRPC build directly on this.
- **Module 08** Security (CORS, CSRF, request smuggling).
