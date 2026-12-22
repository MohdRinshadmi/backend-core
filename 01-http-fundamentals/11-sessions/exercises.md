# Sessions — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run the script. Which assertion proves the fixation defence works?
2. What exactly is in the store? Could someone with a copy of it log in?
3. Why is a fast hash fine here, but not for passwords?

## B. Build

4. Add "log out everywhere".
5. Add a list of active devices.
6. Extend the idle timeout at most once a minute.
7. Remove expired sessions without Redis.

## C. Reason

8. After deploying to two servers, users are randomly logged out. Why?
9. A user changes their password because their account was hacked. What else must happen?
10. Redis is down. Let everybody in, or nobody?
