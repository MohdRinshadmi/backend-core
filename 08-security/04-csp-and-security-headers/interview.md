# CSP and Security Headers — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a Content Security Policy?
2. Which security headers do you know?
3. What is clickjacking, and how do you prevent it?

## Intermediate

4. Nonce or hash?
5. Why is `'unsafe-inline'` a problem?
6. How do you introduce a CSP in an existing application?

## Advanced

7. Why does Google recommend nonces with `strict-dynamic`, and not lists of hosts?
8. What does CSP not protect against?
9. What do COOP and CORP protect against?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A header with rules on what a page may load and execute. The browser enforces them.

**2.** CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP.

**3.** A foreign page embeds yours invisibly and captures clicks. `frame-ancestors`, or the older `X-Frame-Options`.

**4.** A nonce for pages that are created per request. A hash for static content from the cache.

**5.** It allows exactly the scripts that XSS injects, and takes away the main use of the policy.

**6.** Report mode, evaluate reports, rebuild inline scripts, then enforce page by page.

**7.** Studies showed that most lists could be bypassed, since large hosts deliver old libraries or JSONP. Nonces are also shorter and need less care.

**8.** Injected HTML without a script, such as false forms and links. Faults in your own trusted scripts. And everything on the server.

**9.** COOP separates windows, so that a foreign one has no reference to yours. CORP forbids foreign pages from embedding your files. Both limit reading memory through side channels such as Spectre.

</details>
