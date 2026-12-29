# Kubernetes Networking — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/networking.ts`. Why do the new pods get 0% with per-connection balancing?
2. Why does `payments.billing` need 4 queries and `api` only 2?
3. Why can `api` not reach `db` in the third NetworkPolicy step, although an egress rule allows db?

## B. Build

4. In part 1, change the max connection age to 10 minutes. What share do the new pods get in the measured window?
5. In part 2, set ndots to 2. Recount the queries for all four names.
6. Add an Ingress rule `path: /api/v2, Prefix → api-v2`. Where do `/api/v2/orders` and `/api/v20` go?
7. Write a NetworkPolicy so that only pods with `role: frontend` in namespace `web` can reach `app: api` in namespace `shop` on port 3000.

## C. Reason

8. After a scale-up from 4 to 8 pods, latency does not improve, and per-pod dashboards show 4 busy and 4 idle pods. What is your guess, and what do you check?
9. Calls to a partner API time out now and then, but the partner's status page is green. What could be inside your cluster?
10. Your team wants Istio "for observability". What do you ask?
