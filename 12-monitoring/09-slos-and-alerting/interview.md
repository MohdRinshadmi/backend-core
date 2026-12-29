# SLOs and Alerting — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What are SLI, SLO and SLA?
2. How much downtime does 99.9% allow per month?
3. What makes a good alert?

## Intermediate

4. What is an error budget, and how does it change decisions?
5. How do you define a latency SLI?
6. Why alert on symptoms rather than causes?

## Advanced

7. Explain multi-window, multi-burn-rate alerting.
8. How do you handle SLOs for low-traffic services?
9. How would you reduce alert fatigue on a team?

---

## Answer sketches

<details><summary>Show</summary>

**1.** SLI: the measured share of good events. SLO: the target for it over a window. SLA: a contract with penalties, looser than the SLO.

**2.** About 43.2 minutes over 30 days.

**3.** Urgent, actionable, about user impact, with a runbook, rare enough that people trust it.

**4.** 1 − SLO: the failures you may spend. While budget remains, ship. When it runs low, the agreed policy slows releases and moves work to reliability.

**5.** The share of valid requests faster than a threshold, for example under 300 ms, from histogram buckets. Not an average.

**6.** Symptoms are what users feel, and one symptom alert covers many causes. Cause alerts (CPU, one pod) are noisy and often do not matter. Causes belong on dashboards for diagnosis.

**7.** Page when the burn rate is high over both a long window (enough budget at risk) and a short window (still happening): 14.4× over 1 h and 5 min, 6× over 6 h and 30 min. Ticket for 1× over 3 days and 6 h. Fast outages page quickly, blips are ignored, slow burns become tickets.

**8.** Longer windows, a minimum event count, synthetic traffic, or SLOs counted in bad minutes or failed runs instead of ratios.

**9.** Review every page for usefulness, delete or downgrade the rest, move to SLO burn-rate alerts, group and inhibit in Alertmanager, add runbooks, and fix the top recurring causes.

</details>
