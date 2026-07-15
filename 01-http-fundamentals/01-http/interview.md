# HTTP — Interview Questions

## Basic
1. What does "HTTP is stateless" mean, and why is it useful?
2. Name the parts of an HTTP request and response.
3. What separates the headers from the body in an HTTP message?
4. Difference between HTTP and HTTPS (one sentence)?
5. What layer does HTTP sit on, and what does TCP do for it?
6. What is a status code? Give one from each family.
7. Which methods are safe? Which are idempotent?

## Intermediate
8. Why does HTTP/1.1 default to persistent connections? What problem did that solve?
9. What is head-of-line blocking, and how does HTTP/2 address it? Does it fully solve it?
10. How does a server know where an HTTP body ends?
11. Why is putting a token in the URL query string a security risk?
12. What changed between HTTP/1.1, 2, and 3 — and what stayed the same?
13. Why is the `Host` header mandatory in HTTP/1.1?
14. What's the difference between `301` and `302`? Between `401` and `403`?

## Advanced
15. HTTP/2 fixed application-layer HoL blocking but not transport-layer. Explain, then say how HTTP/3 fixes it.
16. Walk through every round trip from typing a URL to receiving the first byte over HTTPS.
17. How would you design an HTTP API to be safely retryable under network failure?
18. What is HTTP request smuggling and what enables it?
19. Why is HTTP semantically stable but wire-different across versions, and why was that design choice important?
20. When would you choose WebSockets, SSE, or gRPC over plain HTTP?

---

## Answer sketches
<details><summary>Show</summary>

**1.** Server keeps no per-client memory between requests; each request is self-contained → any server can serve any request → easy horizontal scaling.

**3.** A blank line (`\r\n\r\n`).

**7.** Safe: GET, HEAD, OPTIONS. Idempotent: GET, HEAD, OPTIONS, PUT, DELETE. Not idempotent: POST, PATCH.

**8.** Opening a TCP (and TLS) connection per request is expensive (extra round trips). Keep-alive reuses one connection for many requests, cutting latency dramatically.

**9.** HoL blocking: one slow message blocks others on the same connection. HTTP/2 multiplexes independent *streams* over one connection → fixed at the HTTP layer. But a lost TCP packet still stalls all streams (TCP-layer HoL). HTTP/3 over QUIC gives each stream independent delivery → fully fixed.

**10.** `Content-Length`, or `Transfer-Encoding: chunked` where each chunk is length-prefixed and a zero-length chunk terminates.

**11.** URLs leak into server logs, browser history, and the `Referer` header sent to third parties.

**13.** One IP can host many virtual sites; the server needs the `Host` header to pick which one.

**14.** `301` permanent (cache it, update links), `302` temporary. `401` "not authenticated" (who are you?), `403` "authenticated but not allowed" (I know you, no).

**16.** DNS lookup → TCP 3-way handshake (1 RTT) → TLS handshake (1–2 RTT) → send request → server processes → first response byte. On HTTP/3 the handshake merges into fewer round trips.

**17.** Use idempotent methods + client-supplied idempotency keys so retries don't duplicate side effects (see Module 01 · Topic 16).

**18.** Request smuggling: two HTTP servers in a chain (proxy + backend) disagree on where one request ends and the next begins — usually via conflicting `Content-Length`/`Transfer-Encoding` — letting an attacker sneak a hidden request.

**20.** WebSockets → bidirectional real-time (chat/games). SSE → one-way server push over HTTP. gRPC → high-throughput internal RPC with strict Protobuf contracts. Plain HTTP/REST → public, browser-facing, cacheable APIs.
</details>
