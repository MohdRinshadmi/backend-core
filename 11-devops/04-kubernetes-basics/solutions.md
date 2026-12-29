# Kubernetes Basics — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** At tick 3 the node is down, but the node controller waits a grace period before deleting its pods. At tick 4 it deletes them, the ReplicaSet creates a replacement, and the scheduler places it at once, because there is room.

**2.** Each lost event is a deletion it never hears about, and it never counts. Nothing ever corrects the difference.

**3.** A pod must fit on one node, and each node has only 4 CPU. Free capacity spread across nodes cannot be combined.

## B. Build

**4.** Yes. Each controller reconciles its own selector, independently. The scheduler places all new pods.

**5.** Sort by least free first. Pods are packed onto fewer nodes, so empty nodes can be removed by the cluster autoscaler. The price is less spare room on each node for spikes.

**6.** Three are scheduled, one per node, and the fourth stays Pending until a fourth node exists. With `preferred` instead of `required`, it would be placed anyway.

**7.** `kind: CronJob`, `schedule: "0 3 * * *"`, `timeZone: "Etc/UTC"`, `concurrencyPolicy: Forbid`, and a job template with `restartPolicy: OnFailure` and the command.

## C. Reason

**8.** The YAML in git says 3, and `apply` restores it. During the incident, scaling is fine, but the change must go into git right after, or an autoscaler should own the number (Topic 06).

**9.** Topology spread constraints or pod anti-affinity across nodes, and a PodDisruptionBudget with `minAvailable: 1`, so the drain waits.

**10.** What problem should it solve that a managed platform (Cloud Run, ECS, Render) does not? Who runs and upgrades it? What will it cost in time? Usually: start managed and simple, move when the need is real.
