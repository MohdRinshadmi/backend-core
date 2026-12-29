# Dashboards — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is the RED method?
2. What is the USE method?
3. What are the four golden signals?

## Intermediate

4. Why show metrics per route rather than in total?
5. Why is saturation more important than utilization?
6. How would you lay out a service dashboard?

## Advanced

7. How can a graph hide an outage?
8. How do you keep dozens of services' dashboards consistent?
9. What is the relation between dashboards and alerts?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Rate, errors and duration for every request-serving service, ideally per route.

**2.** Utilization, saturation and errors for every resource: CPU, memory, pools, queues, disks.

**3.** Latency, traffic, errors and saturation.

**4.** Busy routes dominate totals. A small but critical route can fail badly without moving the total.

**5.** Waits grow non-linearly near full utilization. Saturation measures the waiting directly, while 80% or 95% utilization look similar but feel very different.

**6.** Summary row with SLO status and RED, then per route, then resources, then dependencies, then business, with deploy annotations, units, thresholds and links to logs and traces.

**7.** When zoomed out, each point averages a long step and spikes are diluted. Averaged percentiles, stacking and missing units mislead too.

**8.** Dashboards as code from templates per service type, with variables, reviewed in git and generated for every service.

**9.** Alerts detect and wake people, based on symptoms like SLO burn. Dashboards help investigate once someone is looking. Every alert should link to the right dashboard.

</details>
