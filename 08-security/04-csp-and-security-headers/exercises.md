# CSP and Security Headers — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/headers.ts`. Why is the second script on the page blocked?
2. Why does an old nonce no longer help the attacker?
3. `default-src 'none'`: may the page still be embedded in a frame?

## B. Build

4. Write middleware that sets all headers, with a nonce available to the template.
5. Build a route that receives CSP reports, groups them and limits their number.
6. Write a test that fails if one of your pages has no CSP.
7. Create the CSP for a static page with two inline scripts, by hash.

## C. Reason

8. The marketing team wants a tag manager that loads any scripts. What does that mean for your CSP?
9. HSTS with `max-age` of one year, and afterwards the certificate for a subdomain expires. What happens?
10. The page is to be cached in a CDN. How do you keep a strict CSP?
