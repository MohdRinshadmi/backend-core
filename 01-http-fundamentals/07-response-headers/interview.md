# Response Headers — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does `Content-Type` do in a response?
2. What is `Location` used for?
3. Name three security headers.

## Intermediate

4. What does `Vary` do?
5. When is there no `Content-Length`?
6. What does CSP protect against?

## Advanced

7. How would you introduce a strict CSP on a large old site?
8. What is response splitting?
9. What are HTTP trailers?

---

## Answer sketches

<details><summary>Show</summary>

**1.** It tells the client how to interpret the body.

**2.** The target of a redirect, or the URL of a resource created with 201.

**3.** HSTS, Content-Security-Policy, X-Content-Type-Options.

**4.** It lists the request headers that affected the response, so caches key on them as well as the URL.

**5.** When the size is unknown at the start, so chunked encoding is used, or HTTP/2 framing marks the end.

**6.** It limits the damage of XSS by restricting where scripts and other resources may come from.

**7.** Start with report-only, collect violations, move inline scripts to nonces or hashes, then enforce it page group by page group.

**8.** User input containing CR LF ends up in a header and creates extra headers or a fake response. Node rejects such values.

**9.** Header-like fields sent after a chunked or HTTP/2 body. gRPC uses them for its status. Browser support is limited.

</details>
