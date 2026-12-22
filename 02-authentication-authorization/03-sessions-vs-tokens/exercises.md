# Sessions vs Tokens — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Choose

1. Choose for: a company intranet; a mobile banking app; 30 microservices; a public API for partners.
2. A JWT is 900 bytes and a page makes 80 requests. How much upload is that per page?
3. Does "tokens are for mobile, cookies for web" hold?

## B. Build

4. Run the script. Which checks show the weakness of tokens?
5. Add a per-user `validAfter` time to `verifyToken`.
6. Implement the hybrid: the gateway looks up the session and creates a 60-second token for internal services.
7. What must change so a stolen token cannot be used from another machine?

## C. Reason

8. Your company adds a Redis denylist checked on every request. What have you built?
9. The HS256 secret shared by 12 services leaks from one of them. What is the impact?
10. How long can a demoted admin keep their powers with sessions that cache the role?
