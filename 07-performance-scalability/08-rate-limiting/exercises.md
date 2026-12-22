# Rate Limiting — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/limiters.ts`. How many does each algorithm let through around the border?
2. Which algorithm would you take for "at most 5 SMS per day, exactly"?
3. Why does the token bucket need no timer?

## B. Build

4. Write middleware with a token bucket, 429, `Retry-After` and the `RateLimit` headers.
5. Let expensive requests cost more.
6. Add a daily limit to the limit per second.
7. Prevent the `Map` of buckets from growing for ever.

## C. Reason

8. A school with 800 pupils behind one IP complains about 429. What do you do?
9. After a limit was introduced, the number of requests *rose*. How come?
10. Redis fails. Open or closed?
