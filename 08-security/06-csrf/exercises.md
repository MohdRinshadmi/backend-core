# Cross-Site Request Forgery (CSRF) — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/csrf.ts`. Why is the column "link to a GET" hit in nearly every row?
2. Why does `SameSite=Strict` not help against the attack from the subdomain?
3. Why can the attacker not simply read the token from your form?

## B. Build

4. Write the middleware with `Sec-Fetch-Site`, a fallback to `Origin`, and an exception for webhooks.
5. Write tests: own page, foreign page, subdomain, no header, old browser.
6. Build tokens that expire after 12 hours.
7. Protect the login form against a forged login.

## C. Reason

8. Your frontend moves to `app.shop.example`, the API stays on `api.shop.example`. What has to change?
9. Someone suggests: "We check the `Referer`, then we do not need anything else." Good?
10. An XSS is found on your page. How much is your CSRF protection still worth?
