# Cookies — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a cookie?
2. What do `HttpOnly` and `Secure` do?
3. Session cookie or persistent cookie?

## Intermediate

4. Explain the `SameSite` values.
5. Cookie or `localStorage` for a session token?
6. Signing or encrypting?

## Advanced

7. What do `__Host-` cookies prevent?
8. How do cookies work with a cross-origin API?
9. Why is the signature compared in constant time?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A small named value the server asks the browser to store and return with later requests.

**2.** `HttpOnly` blocks JavaScript access. `Secure` limits sending to HTTPS.

**3.** A session cookie has no expiry and ends with the browser session. A persistent one has `Max-Age` or `Expires`.

**4.** `Strict` is never sent on cross-site requests; `Lax` only on top-level navigation with safe methods; `None` always, and needs `Secure`.

**5.** An `HttpOnly` cookie, because XSS cannot read it. Then handle CSRF.

**6.** Signing detects changes but the value is readable. Authenticated encryption also hides it.

**7.** Subdomains or plain HTTP pages planting a cookie, because the browser requires `Secure`, `Path=/` and no `Domain`.

**8.** The client sets `credentials: "include"`; the server answers with a specific allowed origin and `Access-Control-Allow-Credentials: true`. Across *sites*, `SameSite=None; Secure` is needed as well.

**9.** An ordinary comparison stops at the first difference. Its timing could in principle reveal a correct signature byte by byte.

</details>
