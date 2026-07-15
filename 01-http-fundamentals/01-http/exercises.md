# HTTP — Exercises (30+)

> Try each one first. Answers are in [solutions.md](solutions.md). Runnable starters are in [code/](code/).

## A. Reading the protocol
1. Run `curl -v` on any site and label every `>` and `<` line as request-line, header, status-line, or body.
2. Hand-type a `GET /` request via `nc example.com 80` and get a `200`.
3. Send a request with **no** `Host` header to an HTTP/1.1 server. What status do you get and why?
4. Find the `Content-Type` of `https://api.github.com/zen`. Does it match the body?
5. Identify which HTTP version `https://www.google.com` serves (`curl -sI --http2`).

## B. Building a server (raw Node)
6. Return `200 {"pong":true}` on `GET /ping`.
7. Return `404` JSON for every other route.
8. Add `POST /echo` that returns the request body back.
9. Return the request's `User-Agent` header in the response body.
10. Return different `Content-Type`s based on `?format=json|text`.
11. Make `GET /slow` respond after 3 seconds; observe timing in DevTools.
12. Set `Content-Length` manually and verify with `curl -i`.
13. Stream a body in 3 chunks 1 second apart (`res.write` ×3 then `res.end`).
14. Reject bodies larger than 1 KB with `413 Payload Too Large`.
15. Log method, path, status, and latency for every request.

## C. Status & methods
16. Return the correct status for: created a resource, resource missing, wrong method, server crash.
17. Make `/old` 301-redirect to `/new`. Verify curl follows with `-L`.
18. Return `405` with an `Allow: GET, POST` header on unsupported methods.
19. Implement `OPTIONS /` returning allowed methods.
20. Return `204 No Content` from a `DELETE` and confirm there's no body.

## D. Headers & content
21. Echo back a custom request header `X-Trace-Id` in the response.
22. Add `Cache-Control: max-age=60` and observe browser behavior on reload.
23. Serve a small image with the correct `Content-Type`.
24. Add a `Set-Cookie` header, then read it back on the next request.
25. Compare response sizes with/without `Accept-Encoding: gzip` on a real site.

## E. Client-side
26. Use `fetch` to call `/ping` and print status + JSON.
27. Send a `POST` with a JSON body and correct `Content-Type` via `fetch`.
28. Read and print all response headers from a `fetch` call.
29. Time 10 sequential vs 10 parallel requests to `/slow`. Explain the difference.
30. Make a request that times out after 500ms using `AbortController`.

## F. Stretch
31. Write a tiny HTTP parser: given a raw request string, extract method, path, headers, body.
32. Serve content and observe keep-alive reuse with `curl -v --next` (two requests, one connection).
33. Reproduce head-of-line blocking: one slow route blocking a fast one on HTTP/1.1 with a single connection.
