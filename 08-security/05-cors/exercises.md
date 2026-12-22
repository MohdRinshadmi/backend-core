# Same-Origin Policy and CORS — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/cors.ts`. Why is an order created in part 2, but not in part 3?
2. Same origin, same site, or neither: `https://a.example.com` and (a) `https://b.example.com`, (b) `http://a.example.com`, (c) `https://a.example.com:444`, (d) `https://a.example.org`.
3. Why does `fetch` in Node not report a CORS error?

## B. Build

4. Write CORS middleware with a list per environment, and tests for allowed, foreign and missing origins.
5. Allow all subdomains of `preview.example`, without any of the mistakes from the lesson.
6. Make `RateLimit-Remaining` readable for the page.
7. Put frontend and API on one origin with a proxy, and count how many requests are saved.

## C. Reason

8. A colleague wants to fix a CORS error by sending the origin back. What can happen?
9. Your API uses only `Authorization: Bearer` and no cookies. Is `*` dangerous?
10. Users of a bank have a browser extension that switches off CORS. Whose problem is that?
