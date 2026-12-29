# Chaos Engineering — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is chaos engineering?
2. What is a steady-state hypothesis?
3. Why limit the blast radius of an experiment?

## Intermediate

4. What faults would you inject first for a typical web service?
5. How do abort conditions work?
6. What is a game day?

## Advanced

7. How would you introduce chaos engineering to a team that has never done it?
8. How do chaos engineering and SLOs relate?
9. Design an experiment to verify a database failover.

---

## Answer sketches

<details><summary>Show</summary>

**1.** Controlled experiments that inject realistic failures to verify how a system behaves.

**2.** A statement that a user-facing metric stays within bounds while a fault is injected.

**3.** Experiments can be wrong; limiting them keeps the cost of being wrong small.

**4.** Latency and errors on dependencies, killing instances, losing a zone, filling a disk.

**5.** Automatic checks on steady-state metrics during the experiment; crossing a threshold removes the fault at once.

**6.** A planned session where a team runs experiments or scenarios and tests software, alerts, runbooks and people.

**7.** Start with past incidents, small experiments in staging, a game day, visible results and fixes; then production with tight limits; then automation.

**8.** SLOs define the steady state and the abort thresholds; the error budget (Module 12, Topic 09) limits how much risk experiments may take.

**9.** Steady state: write success rate and latency. Hypothesis: failover completes within the RTO with no data loss beyond the RPO. Fault: stop the primary in staging, then in production at a quiet time. Measure detection time, promotion time, client reconnection, lost writes; check fencing.

</details>
