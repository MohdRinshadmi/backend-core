# Refresh Tokens — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run the script. Trace what happens to r1, r2 and r3.
2. Why is the other device unaffected?
3. Why is the family's expiry passed on to each successor?

## B. Build

4. Add a grace period of 10 seconds.
5. Write a `fetch` wrapper that refreshes on 401 and repeats the request once.
6. Show users their devices and let them log one out.
7. What happens on a password change?

## C. Reason

8. The thief uses the stolen token **before** the user does. Is it detected?
9. What if the user never returns?
10. Why is hashing with SHA-256 sufficient here?
