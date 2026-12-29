# Probes and Rolling Updates — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Zero errors under load
In a kind cluster, run a load test (k6, autocannon) against a Deployment with 3 replicas while you do 10 rollouts. Get the error count to 0. Write down every change that was needed.

**Hint:** preStop, closing keep-alive connections, readiness during shutdown, and the ingress controller's own delay.

## 2. Automatic rollback
Make a pipeline deploy, wait for `rollout status`, run a smoke test, and run `rollout undo` if either fails. Test it with a version that crashes, and one that starts but answers 500.

## 3. The right liveness probe
Build an app that can deadlock its event loop (a busy loop triggered by a request). Design a liveness probe that catches this, but not a 5 s GC pause or a slow database.

**Hint:** event loop delay, measured inside the process (Module 12, Topic 10).

## 4. Readiness and dependencies
Find a case where checking a dependency in readiness is right, and one where it is wrong. What decides it?
