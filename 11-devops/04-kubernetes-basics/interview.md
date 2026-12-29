# Kubernetes Basics — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What problem does Kubernetes solve?
2. What is a pod?
3. What is the difference between a Deployment and a pod?

## Intermediate

4. What happens step by step after `kubectl apply` of a new Deployment?
5. How does a Service find its pods?
6. What does the scheduler consider when placing a pod?

## Advanced

7. What does "level-triggered" mean, and why does it matter?
8. What happens when a node dies?
9. When would you advise against Kubernetes?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Running many containers across many machines: placement, self-healing, rolling updates, service discovery and scaling, declared as a desired state.

**2.** The smallest unit: one or more containers that share network and volumes and are scheduled together.

**3.** A Deployment manages replaceable pods through ReplicaSets: their number and how to replace them. A bare pod is not recreated when it dies.

**4.** The API server stores it, the Deployment controller creates a ReplicaSet, the ReplicaSet controller creates pods, the scheduler assigns nodes, the kubelets start the containers and report status.

**5.** By label selector, and only pods that are ready. They appear as its endpoints.

**6.** Requests against unreserved capacity, node selectors and affinities, taints and tolerations, spread constraints, and volume locations.

**7.** Controllers act on the difference between desired and actual state, not on single events. Lost events or restarts do no harm.

**8.** After missing heartbeats and a grace period, its pods are deleted, and their controllers create replacements on healthy nodes.

**9.** Small teams, few services, and a managed platform that already covers the needs. The operational cost would outweigh the benefits.

</details>
