# Cross-Site Request Forgery (CSRF) — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is CSRF?
2. Why do cookies play a part in it?
3. How do you protect an application?

## Intermediate

4. What is the difference between `Lax` and `Strict`?
5. How does a CSRF token work?
6. What is `Sec-Fetch-Site`?

## Advanced

7. Does a single-page application with a JSON API need CSRF protection?
8. What is the weakness of the double-submit cookie?
9. How do CSRF and clickjacking differ?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A foreign page triggers a request in the victim's browser that changes something, using the existing login.

**2.** The browser attaches them to every request to the target, no matter which page triggers it.

**3.** `SameSite`, checking the origin or a token for every change, and no changes by GET.

**4.** `Strict` never sends the cookie from outside, not even when following a link. `Lax` allows it for navigation by GET.

**5.** The server gives a value tied to the session to its own page, and demands it with each change. Foreign pages cannot read it.

**6.** A header in which the browser says how the triggering page relates to the target. Scripts cannot change it.

**7.** If it logs in by cookie, yes. If it sends a token in the header, no. Checking the JSON content type helps, but is a side effect and not a design.

**8.** If cookie and field are merely compared, somebody who can set cookies from a subdomain can supply both. So sign the value and tie it to the session, or use the `__Host-` prefix.

**9.** With CSRF, the foreign page sends the request itself. With clickjacking, the victim clicks on the real page, and the request is genuine. CSRF protection does not help there, but `frame-ancestors` does (Topic 04).

</details>
