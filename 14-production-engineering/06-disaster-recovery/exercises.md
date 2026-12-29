# Disaster Recovery — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/dr.ts`. Why is the p95 of lost writes so close to the median, while the p99 is huge?
2. In part 2, which single step would you speed up first for backup and restore?
3. In part 3, why does the 1-minute TTL row still show 1.7% after 2 hours?

## B. Build

4. Add a "delayed replica" to part 1 that applies changes 1 hour late. What does it protect against?
5. Change part 2's database to 200 GB. How does the ranking of concerns change?
6. In part 4, implement a lease: the old primary stops accepting writes 10 s after it can no longer renew its lease. Count conflicts.
7. Write a DR runbook (one page) for a service with a warm standby.

## C. Reason

8. The business asks for RPO 0 and RTO 1 minute for everything. How do you respond?
9. Should failover be automatic or manual?
10. Your DR region uses the container registry in the primary region. What happens during a disaster?
