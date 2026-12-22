# Load Balancing — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/balancer.ts`. What does the slow server do to p99 with round robin?
2. Why does the script show nearly the same p99 for power of two and for least connections?
3. Which check is right: "restart if Redis cannot be reached"?

## B. Build

4. Write round robin that skips ill servers.
5. Write weighted round robin without all the requests to the strong one coming in one block.
6. Add passive checks: after 5 errors in a row, a break of 10 seconds, doubled each time.
7. Put nginx in front of two Node processes and replace one under load without any error.

## C. Reason

8. After each deployment there are some 502 errors for a few seconds. Why?
9. After a short database failure, all servers restarted and the system was down for ten minutes. What was wrong?
10. You have eight balancers with "least connections", and requests still arrive in bursts. Why?
