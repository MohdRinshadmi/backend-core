# Password Hashing — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run the script. How does the time change when N doubles?
2. Two users have the same password. Are their stored strings equal?
3. An attacker can test 10 billion SHA-256 hashes per second. How long for all 8-character lowercase passwords?

## B. Build

4. In the script, what does `DUMMY` achieve? Remove it and measure.
5. Add a pepper.
6. Reject passwords found in breaches without sending them to anyone.
7. Limit login attempts.

## C. Reason

8. You inherit unsalted MD5 hashes. Secure the table today.
9. Is hashing in the browser before sending useful?
10. Login takes 250 ms of CPU and you have 4 cores. How many logins per second can you handle?
