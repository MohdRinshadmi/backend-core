# Kubernetes Basics — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/control-loop.ts`. Why is the dip at tick 3 only one tick long?
2. Why does the edge-triggered controller end with exactly as many missing pods as events were lost?
3. Why are 3 pods of 5 CPU pending in a cluster with 12 free CPU?

## B. Build

4. Add a second Deployment (`app: worker`, 2 replicas) to the script's cluster, and kill a node. Do both recover?
5. Change the scheduler to prefer the fullest node that still fits (bin packing). What changes in part 3, and why would a cloud bill like it?
6. Add an anti-affinity rule: never two `app: api` pods on the same node. What happens with 4 replicas on 3 nodes?
7. Write the YAML for a CronJob that runs `node dist/cleanup.js` every night at 03:00 UTC, and never twice at once.

## C. Reason

8. A colleague runs `kubectl scale deploy api --replicas 10` during an incident. The next deploy brings it back to 3. Why, and what should the process be?
9. Your service has 2 replicas, and both happen to be on the same node, which is drained for an upgrade. What do you add?
10. Your startup has 3 developers and 4 services. The CTO wants Kubernetes. What do you ask?
