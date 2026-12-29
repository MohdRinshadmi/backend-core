# Probes and Rolling Updates — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What are liveness, readiness and startup probes?
2. What happens during a rolling update?
3. What does `maxUnavailable: 0` mean?

## Intermediate

4. What should a liveness probe check, and what not?
5. How does a readiness probe protect you from a broken release?
6. What happens step by step when a pod is deleted?

## Advanced

7. Why do requests fail during deploys even with graceful shutdown, and how do you fix it?
8. How can a probe cause an outage?
9. What is a PodDisruptionBudget, and what does it not cover?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Liveness: restart if stuck. Readiness: send traffic only when able to serve. Startup: give slow starters time before the other two begin.

**2.** New pods are created, the controller waits until they are ready, then removes old ones, within the surge and unavailability limits.

**3.** The number of ready pods may never drop below the desired replicas during the update.

**4.** Only whether the process is alive and responsive. Not databases or other services, since restarting cannot fix them.

**5.** The controller waits for new pods to be ready before removing old ones. A broken version never becomes ready, so the rollout stops with the old pods serving.

**6.** It is marked terminating. In parallel: endpoints remove it, and the kubelet runs preStop, then sends SIGTERM. After the grace period, SIGKILL.

**7.** Endpoint removal takes time to reach every proxy, while SIGTERM arrives immediately. A preStop sleep keeps the pod serving until no traffic arrives, then it drains.

**8.** A liveness probe that checks a shared dependency restarts all pods at once. A tight timeout restarts pods under load, which increases the load on the rest.

**9.** A limit on how many pods voluntary disruptions (drains, autoscaling) may remove at once. It does not cover crashes or node failures.

</details>
