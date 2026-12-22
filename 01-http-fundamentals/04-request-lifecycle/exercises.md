# HTTP Request Lifecycle — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Measure

1. Run the curl timing command on a nearby site and on one far away. Which stages grow?
2. Run it twice on the same site. Which stage shrinks the second time, and why?
3. Request the same URL twice in one curl command. What is different about the second?
4. Given dns 0.02, tcp 0.12, tls 0.22, ttfb 0.82, total 0.85: where is the problem?

## B. Build

5. In `code/lifecycle.ts`, move `auth` before `requestId`. What do you lose?
6. Add a timeout middleware that answers 503 after one second.
7. Detect that the client went away.
8. Why must the error handler check `res.headersSent`?

## C. Reason

9. A proxy has a 30 s timeout, and the app a 60 s database timeout. What goes wrong?
10. Users in India see 900 ms and users in Virginia 100 ms, for the same endpoint. Your server is in Virginia. Is it the code?
