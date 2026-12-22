# Content Types — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Explore

1. Send the same two fields with `curl -d`, `curl -F` and `curl --json` to a server that prints the raw body. Compare them.
2. What does `a=fish+%26+chips` decode to?
3. Parse `{"id": 9007199254740993}` in Node. What do you get?

## B. Build

4. Run the code, then send a body with `text/xml`. Which status?
5. Add support for `text/plain`.
6. Make the size limit 10 MB for multipart and 100 KB for everything else.
7. Show that `body += chunk` can corrupt text.
8. Stream a million records as NDJSON.

## C. Reason

9. Why is accepting only `application/json` a partial CSRF defence?
10. An upload endpoint trusts the part's `Content-Type: image/png`. What is the attack?
11. Should an API send files inside JSON as base64?
