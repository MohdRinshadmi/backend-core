# Request Headers — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a header?
2. `Accept` or `Content-Type`?
3. Why is `Host` required?

## Intermediate

4. How do you find the client's real IP behind a load balancer?
5. `Origin` or `Referer`?
6. What is content negotiation?

## Advanced

7. What is request smuggling?
8. How do headers change in HTTP/2?
9. Could a custom header defend against CSRF?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A name and value that describe the request or the body, sent before the body.

**2.** `Accept`: formats the client wants back. `Content-Type`: the format of the body being sent.

**3.** One IP address can serve many sites, and the server needs to know which one.

**4.** Take `X-Forwarded-For`, start at the right and skip as many entries as you have trusted proxies.

**5.** `Origin` holds scheme, host and port. `Referer` can include the path and may be removed by policy.

**6.** The client ranks formats, languages and encodings; the server picks one and labels its answer.

**7.** Two servers disagree on where a request ends, usually because of `Content-Length` against `Transfer-Encoding`, so hidden bytes become the start of the next user's request.

**8.** Lowercase names, pseudo-headers such as `:path`, HPACK compression, and no connection-level headers.

**9.** Yes. Other sites cannot add one without a CORS preflight, which your server refuses.

</details>
