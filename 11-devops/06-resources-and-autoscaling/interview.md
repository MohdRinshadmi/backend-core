# Resources and Autoscaling — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the difference between requests and limits?
2. What happens when a container exceeds its memory limit?
3. What does the HPA do?

## Intermediate

4. Why are many teams careful with CPU limits?
5. How do you size the Node heap in a container?
6. What are the QoS classes?

## Advanced

7. Why does an HPA need a scale-down stabilization window?
8. How long does it take from a traffic spike to a new pod serving, and what follows from that?
9. Which metric would you autoscale a queue worker on, and why not CPU?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Requests reserve capacity and are used for scheduling. Limits are the ceiling enforced by the kernel.

**2.** It is killed by the kernel (OOMKilled, exit code 137) and restarted.

**3.** It changes the replica count of a Deployment so that a metric stays near a target: desired = ceil(current × metric / target).

**4.** The CFS quota is per 100 ms period and shared by all threads. Bursts cause throttling and high tail latency even at low average use.

**5.** Set `--max-old-space-size` to about 75% of the memory limit, leaving room for memory outside the heap.

**6.** Guaranteed (requests = limits), Burstable (some set), BestEffort (none). They decide the eviction order under node pressure.

**7.** Without it, it scales down after every dip and up after every bump. Each change costs a shutdown or a cold start, and too few pods are left for the next spike.

**8.** Metrics delay, the HPA interval, possibly a new node, image pull, startup and readiness: one to several minutes. So keep headroom with a target below 100%, and scale ahead of known spikes.

**9.** Queue length or the age of the oldest job. Workers that wait on I/O are full at low CPU, and CPU does not say how far behind the queue is.

</details>
