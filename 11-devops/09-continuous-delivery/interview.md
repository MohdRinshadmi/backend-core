# Continuous Delivery — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between continuous delivery and continuous deployment?
2. Why are small deploys safer than large ones?
3. What is blue-green deployment?

## Intermediate

4. Why should the same image be promoted through environments?
5. How does a canary release work?
6. What is GitOps?

## Advanced

7. How do you design an automatic canary analysis that does not cry wolf?
8. How do you change a database schema so that rollbacks stay possible?
9. How do you make a configuration change roll out safely in Kubernetes?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Delivery: every change on main is always deployable with one click. Deployment: each green change is deployed automatically.

**2.** Fewer changes per deploy means fewer suspects when something breaks, a smaller blast radius, and an easier rollback.

**3.** Run the new version next to the old one, switch all traffic at once, and switch back instantly if needed.

**4.** Rebuilding can pick up different dependencies and tools. Promoting the same digest guarantees that production runs what was tested.

**5.** A small share of traffic goes to the new version. Metrics are compared with the stable version, and it is promoted step by step or rolled back.

**6.** Git holds the desired state of each environment, and an agent in the cluster continuously reconciles the live state to it.

**7.** Compare against a baseline at the same time, require a minimum number of requests, use a margin for normal variation, and look at errors, latency and a business metric.

**8.** Expand and contract: add new structures compatible with the old code, deploy code that works with both, migrate data, and remove old structures only after no old code runs.

**9.** Treat it as a code change: put the content hash into the ConfigMap name (Kustomize generator, or a checksum annotation in Helm), so the pod template changes and a normal rollout happens.

</details>
