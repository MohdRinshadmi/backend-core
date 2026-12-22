# Timeouts and Retries — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/retries.ts`. How do the peaks differ with and without jitter?
2. Why does the retry budget in the script hardly change anything for brief faults, but a great deal in a complete failure?
3. A call has a timeout of 3 s and three attempts. How long does the user wait at most?

## B. Build

4. Write `fetchWithRetry` that respects `Retry-After`.
5. Write `hedge(fn, afterMs)`.
6. Pass the remaining time on between two services.
7. Search your project for calls without a time limit.

## C. Reason

8. A service was overloaded for 30 seconds, but stays down for 40 minutes. Nobody changed anything. Why?
9. Someone sets the timeout of the gateway to 5 s, and the service behind it has 10 s. What happens?
10. Would you use hedging for database queries?
