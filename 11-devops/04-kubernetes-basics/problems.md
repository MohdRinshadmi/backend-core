# Kubernetes Basics — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A local cluster
Start a cluster with kind or k3d. Deploy a Node API with 3 replicas and a Service. Delete pods, drain a node, and watch with `kubectl get pods -w` how it recovers.

## 2. Write a controller
Write a small controller in Node that watches a ConfigMap with a number and keeps that many pods of a fixed image running. Make it level-triggered, and kill it in the middle.

**Hint:** list, then watch from the list's `resourceVersion`. Re-list when the watch fails.

## 3. Why is it Pending?
Create pods that stay Pending for five different reasons (CPU, memory, node selector, taint, volume zone). Find each reason only from `kubectl describe`.

## 4. Kubernetes or not
For a company of your choice (10 services, 2 teams, one cloud), compare Kubernetes, a managed container service and a PaaS: cost, skills, lock-in, time to the first deploy.
