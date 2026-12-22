# CDNs — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Observe

1. Run `curl -sI` twice on a large site. Which header shows a hit, and what does `Age` say?
2. Run `code/edge.ts`. How many requests reach the origin when 50 edges miss at once, with and without a shield?
3. In the script, why may two users' `/me` requests not share one upstream request?

## B. Build

4. Set headers for: `app.3f9a1c.js`; the home page; `/api/cart`; a public price list.
5. Write a function that normalises the query string for the cache key.
6. Serve German and English pages from one URL without ruining the hit ratio.
7. Give a customer a download link that works for ten minutes.

## C. Reason

8. After a deploy, some users see a broken page. The HTML is old, and its JS file is gone. What happened?
9. A user sees another user's account page. What happened, and what do you do first?
10. Your API gets 1,000 requests per second for the same public data. Is caching for five seconds worthwhile?
