# Continuous Delivery — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/delivery.ts`. Why does blue-green fail fewer requests than "all at once", although everyone gets the bad version?
2. Why does the naive canary analysis roll back 169 of 200 good releases?
3. In expand and contract, why may `name` only be dropped "days later"?

## B. Build

4. In part 2, add a canary that judges after 50 requests instead of 200. Count mistaken rollbacks of good releases and failed requests of the bad one.
5. Add a strategy "canary 5%, but a person must notice" (alert after 5 min). How does it compare?
6. Plan expand and contract for splitting an `address` text column into `street`, `city` and `zip`, with each deploy listed.
7. Write a Kustomize overlay for staging that sets 2 replicas, a different hostname and `LOG_LEVEL=debug`.

## C. Reason

8. Your team deploys once a month, and each release causes an incident. Management proposes a deploy freeze of two weeks before each release. What do you propose instead?
9. Your service gets 3 requests per minute. Does a canary make sense?
10. A hotfix is urgent at 2 a.m. GitOps takes 3 minutes to sync. A colleague wants to `kubectl set image` directly. What do you say?
