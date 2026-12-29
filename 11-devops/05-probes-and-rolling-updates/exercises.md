# Probes and Rolling Updates — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/rollout.ts`. Why does "closes the server at once" fail as often as "exits at once"?
2. Why does the rollout without a readiness probe replace all four pods with the broken version?
3. Why is the outage 45 s and not 30 s when liveness checks the database?

## B. Build

4. In part 1, change the propagation delay to 1,000 ms and keep the preStop sleep at 600 ms. What happens, and what is the rule?
5. In part 2, add `maxUnavailable: 1`. How many requests fail with a readiness probe now, and why?
6. In part 3, stagger the probes of the pods. Does it help if liveness still checks the database?
7. Write `/health/live` and `/health/ready` for an Express app that warms a cache for 15 s on start and drains on SIGTERM.

## C. Reason

8. Pods restart a few times a day, and the logs show no error. Where do you look?
9. A colleague proposes one `/health` endpoint, used for all three probes, that checks the database, Redis and two partner APIs. What do you say?
10. A deploy takes 12 minutes for 20 replicas. Which settings make it faster, and what do you give up for each?
