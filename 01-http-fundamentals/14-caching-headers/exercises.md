# Caching Headers — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Explore

1. Open a large site in DevTools and reload through a link. Find one response from disk cache, one 304 and one 200.
2. Request a CDN-hosted file twice with `curl -sI`. What happens to `Age`?
3. What is the remaining freshness for `max-age=600` with `Age: 450`?

## B. Build

4. In `code/browser-cache.ts`, change `/style.css` to `no-store`. How many requests reach the server now?
5. Write a build step that gives files hashed names.
6. Add `stale-if-error` to the toy cache.
7. Add a key per user to a shared cache. Why is this still not a good idea?

## C. Reason

8. You shipped `index.html` with `max-age=31536000`. How do you recover?
9. A user presses Back after logout and sees private data. Fix it.
10. An API gets 1,000 identical requests per second. What does a 2-second shared cache achieve?
