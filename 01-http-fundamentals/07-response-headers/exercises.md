# Response Headers — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Explore

1. Run `curl -I` on three sites. Which security headers does each send?
2. Find a response with an `Age` header. What does it tell you?
3. Open DevTools on a page with `Server-Timing`. Where is it shown?

## B. Build

4. In the code, replace `Buffer.byteLength` with `.length` for a body with non-ASCII text. What does the client receive?
5. Serve a CSV that downloads as `report.csv`.
6. Support a filename containing non-English letters.
7. Write middleware that sets the standard headers on every response.
8. Send a `Server-Timing` header with the database and total time.

## C. Reason

9. Your API echoes `Access-Control-Allow-Origin` from the request's `Origin`. Why is `Vary: Origin` needed?
10. A handler streams a large export and fails halfway. The status was 200. How does the client find out?
11. Why does hiding `Server: nginx/1.18` not make you secure?
