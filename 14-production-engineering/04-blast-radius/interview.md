# Blast Radius — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is blast radius?
2. What causes most large outages?
3. Why deploy in waves?

## Intermediate

4. What is bake time, and how long should it be?
5. What is a cell?
6. How does shuffle sharding work?

## Advanced

7. Design a deployment process for a service in 20 regions.
8. A single tenant's request crashes your API servers. How do you contain it?
9. What is static stability, and give an example?

---

## Answer sketches

<details><summary>Show</summary>

**1.** The share of users or of the system affected by one failure.

**2.** Changes (deploys, configuration, flags), bad inputs or load from one customer, and shared dependencies.

**3.** So a bad change shows up in a small part of the system and can be stopped before the rest gets it.

**4.** Waiting between waves so slow problems appear. Long enough for the failure modes you fear: hours for the first region, sometimes a day.

**5.** An independent copy of the full stack serving a subset of customers, behind a thin router.

**6.** Each tenant gets a random small set of workers. Very few tenants share the whole set, so one bad tenant affects almost nobody.

**7.** Canary in one zone with automated analysis, then one region with hours of bake, then waves of growing size, never two waves at once, automatic stop on alerts, and the same pipeline for configuration.

**8.** Bound retries, isolate tenants (cells or shuffle sharding), quarantine the payload at the edge, then fix the parser.

**9.** The data plane keeps working without the control plane: e.g. servers keep serving with cached flags and configuration when the config service is down.

</details>
