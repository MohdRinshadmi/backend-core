# Request Headers — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Explore

1. Print `req.headers` and `req.rawHeaders` for a request from curl and one from a browser. What differs?
2. Send `curl -H 'X-Test: 1' -H 'X-Test: 2'`. What does Node give you?
3. Decode `Authorization: Basic YWRhOnNlY3JldA==`. Is it secure?
4. Use `fetch` in the browser console to set `Host` or `Cookie`. What happens?

## B. Build

5. Using `negotiate()` from the code, return `406` when nothing matches.
6. Make `/me` require a Bearer token.
7. Log the client IP correctly behind one proxy.
8. Redact secrets before logging headers.

## C. Reason

9. An app limits by the **first** entry in `X-Forwarded-For`. How do you bypass the limit?
10. A password-reset email builds its link from `req.headers.host`. Describe the attack.
11. Why is hiding an admin page behind a `Referer` check useless?
