# Topic 09 — SLOs and Alerting

> Decide how reliable is reliable enough, measure it, and wake people up only when that promise is really in danger. Everything else can wait for a ticket.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Books, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A train company's punctuality target.**

The company promises that 99% of trains this month arrive within 5 minutes of the timetable. It does not promise 100%, because that would mean never doing track work, never running in snow, never adding a new line. The 1% is a **budget** it can spend on those things.

The station manager is not phoned for every one-minute delay. They are phoned when something is eating the month's budget fast, like a signal failure that stops all trains. A slow problem, like one line always running a bit late, becomes a task for Monday. And if the budget is nearly gone by the 20th, the company postpones the risky timetable change until next month.

## The problem

Two common ways to alert, and both fail:

- **Alert on everything** (CPU above 80%, one error spike, one slow minute). People get paged all night for things that hurt nobody. They start to ignore pages, and then miss the real one.
- **Alert on nothing until customers complain.** You learn about outages from Twitter.

SLOs give a third way: agree on what "working" means for users, set a target, and alert on **how fast you are using up the allowed failures**.

## SLI, SLO, SLA

| Term | What it is | Example |
|---|---|---|
| **SLI**: indicator | A ratio of good events to valid events | Checkout requests that returned non-5xx in under 300 ms, divided by all checkout requests |
| **SLO**: objective | A target for the SLI over a window | 99.9% over 30 days, rolling |
| **SLA**: agreement | A contract with a penalty, looser than the SLO | 99.5%, or the customer gets credits |

Good SLIs measure what the user feels:

| Kind | SLI |
|---|---|
| Availability | Share of requests that succeed (not 5xx, not timeout) |
| Latency | Share of requests faster than a threshold (300 ms). A ratio, not an average |
| Freshness | Share of reads that see data less than 1 minute old |
| Correctness | Share of records processed without error |

Measure as close to the user as you can: the load balancer or the client, not only the app's own view. Leave out events the user caused (400s, 404s for bad links) from "valid".

## How many nines

| SLO | Allowed downtime per 30 days |
|---|---|
| 99% | 7.2 hours |
| 99.9% | 43.2 minutes |
| 99.95% | 21.6 minutes |
| 99.99% | 4.3 minutes |

Each extra nine costs a lot more: redundancy, automation, slower releases. A service that calls three dependencies at 99.9% each cannot be better than about 99.7% unless it handles their failures. Pick the lowest target users are happy with. 100% is the wrong target for almost everything.

## The error budget

**Error budget = 1 − SLO.** With 99.9%, 0.1% of requests may fail this month.

From the script, 30 days at 1,000 requests a minute, SLO 99.9%:

| | Failed requests | Share of the budget |
|---|---|---|
| Budget | 43,200 (= 43.2 minutes of full outage) | 100% |
| One 15-minute total outage | 15,000 | 35% |
| A slow burn: 0.4% errors for 3 days | 17,280 | **40%** |
| 80 one-minute blips of 5% | 4,000 | 9% |
| Normal background errors | 3,879 | 9% |
| **Used** | | **93%** |

The quiet slow burn cost more than the loud outage. Any alert you design must catch both.

The budget also decides **what the team works on**. From the script:

| After day | Budget used | Error budget policy |
|---|---|---|
| 7 | 40% | Ship as usual |
| 14 | 69% | Slow down: risky changes need a rollback plan |
| 21 | 88% | Slow down |
| 30 | 93% | Freeze features, spend the time on reliability |

Product and engineering agree on this policy in advance. Reliability stops being an argument and becomes a number.

## Burn rate

**Burn rate** = how fast you spend the budget compared with spending exactly all of it over the window. 1× uses the whole budget in 30 days.

From the script:

| Burn rate | Error ratio (at 99.9%) | Whole budget gone in | Budget used in 1 hour |
|---|---|---|---|
| 1× | 0.10% | 30 days | 0.1% |
| 6× | 0.60% | 5 days | 0.8% |
| 14.4× | 1.44% | 2.1 days | **2%** |
| 100× | 10% | 7.2 hours | 13.9% |
| 1000× | 100% | 43 minutes | all of it |

## Alerts that work

The script runs three rules over the same 30 days:

| Rule | Pages | False pages | Outage paged after | Slow burn noticed |
|---|---|---|---|---|
| Error ratio > 1% for 1 minute | 81 | **80** | 1 min | never |
| Error ratio > 1% for 5 minutes | 1 | 0 | 5 min | never |
| **Burn rate, several windows** | 1 | 0 | 1 min | ticket after 16 h |

- The 1-minute threshold pages for every harmless blip: 80 false pages in a month. That is how alert fatigue starts.
- Adding "for 5 minutes" removes the noise but is 5 minutes late. It still never sees the slow burn, because 0.4% is below 1%.
- **Multi-window, multi-burn-rate** alerts (from Google's SRE Workbook) catch both, with no false pages:

| Severity | Long window | Short window | Burn rate | Meaning |
|---|---|---|---|---|
| Page | 1 h | 5 min | 14.4× | 2% of the budget in an hour |
| Page | 6 h | 30 min | 6× | 5% in 6 hours |
| Ticket | 3 days | 6 h | 1× | 10% in 3 days |

The **long window** proves the problem is big enough to matter: one bad minute does not reach 2% of a month. The **short window** proves it is still happening, so the alert stops soon after a fix instead of firing for another hour.

In Prometheus, using recording rules for each window:

```yaml
groups:
  - name: checkout-slo
    rules:
      - record: slo:checkout_errors:ratio_rate5m
        expr: |
          sum(rate(http_requests_total{job="checkout", code=~"5.."}[5m]))
          / sum(rate(http_requests_total{job="checkout"}[5m]))
      - record: slo:checkout_errors:ratio_rate1h
        expr: |
          sum(rate(http_requests_total{job="checkout", code=~"5.."}[1h]))
          / sum(rate(http_requests_total{job="checkout"}[1h]))
      - alert: CheckoutErrorBudgetFastBurn
        expr: |
          slo:checkout_errors:ratio_rate1h > (14.4 * 0.001)
          and slo:checkout_errors:ratio_rate5m > (14.4 * 0.001)
        labels: { severity: page }
        annotations:
          summary: "Checkout is spending its error budget 14x too fast"
          runbook_url: "https://runbooks.internal/checkout/errors"
```

A latency SLI uses the histogram (Topic 05): `rate(..._bucket{le="0.3"}[5m]) / rate(..._count[5m])`. Tools such as Sloth and Pyrra generate all these rules from a short SLO file.

## What deserves a page

A page must be **urgent, actionable and user-facing**. Ask:

- Are users hurt now, or will they be soon? If not, a ticket.
- Can the person paged do something? If not, fix the alert.
- Does it have a **runbook** link: what it means, dashboards, first steps?

Alert on **symptoms** (errors, latency, the SLO), not causes (CPU, one pod restarting). Causes belong on dashboards to find out why. A few cause alerts are fine when they predict a sure outage: disk full in 4 hours, certificate expiring in 7 days.

**Alertmanager** handles the rest: **grouping** (one page for 50 pods, not 50 pages), **inhibition** (no "API errors" page while "database down" is firing), **silences** for planned work, and **routing** (page to on-call, ticket to the team's queue).

## In production

- Start with one or two SLOs for the most important user journeys (login, checkout), not one per endpoint.
- Write the SLO, the SLI query, the alerts and the budget policy together, and review them every quarter.
- Every page gets a runbook. After each page, ask whether it was useful. Delete or fix the ones that were not.
- Keep a little budget on purpose. If you never use it, the target is too strict or you are shipping too slowly.
- Track pages per week per on-call person. More than a couple a shift burns people out.

## Common mistakes

- 100% or "five nines" for a service that does not need it.
- Average latency as an SLI, instead of the share of requests under a threshold.
- Paging on CPU, memory or single errors.
- Simple threshold alerts that are both noisy and blind to slow burns.
- An SLO nobody looks at, with no budget policy behind it.
- Alerts with no runbook, sent to a channel everyone has muted.

## Advantages and disadvantages

**Advantages**

- Far fewer pages, and each one matters.
- Catches both sudden outages and slow degradation.
- A shared number for deciding between features and reliability.

**Disadvantages**

- Needs good SLIs, which takes thought and data.
- Low-traffic services make ratios jumpy: one error in ten requests is 10%.
- Teams must actually follow the budget policy, or it is only a dashboard.

## When to use it, and when not

**Use it when**

- A service has users and someone is on call for it.

**Avoid it when**

- Very low traffic or batch jobs: use synthetic checks, or SLOs over longer windows and counts of failed runs instead of ratios.

## Interview questions

**What is an error budget, and how is it used?** It is 1 minus the SLO: the share of requests allowed to fail in the window. 99.9% over 30 days allows 43.2 minutes of full outage. While budget remains, the team ships features. When it runs low, a policy agreed in advance slows or freezes risky changes and moves effort to reliability.

**Why use multi-window burn-rate alerts instead of a threshold?** A threshold is either noisy (pages for blips) or slow, and it misses problems below the threshold that still drain the budget. Burn-rate alerts page only when a meaningful share of the budget is at risk. The long window filters noise, the short window confirms the problem is ongoing, and a slow-burn rule turns small, long problems into tickets.

## Exercises

1. A 99.95% SLO over 30 days. How many minutes of full outage does the budget allow?
2. Your error ratio is 0.6% with a 99.9% SLO. What is the burn rate, and when is the budget gone?

<details><summary>Answers</summary>

1. 30 × 24 × 60 × 0.0005 = 21.6 minutes.
2. 0.6% / 0.1% = 6×. The whole budget is gone in 30 / 6 = 5 days.
</details>

## Summary

An SLI is the share of good events, an SLO is the target for it over a window, and an SLA is the looser contract. The error budget, 1 minus the SLO, is the number of failures you may spend. 99.9% over 30 days is 43.2 minutes. In the script, a quiet 0.4% slow burn used 40% of the budget, more than a 15-minute outage. Simple threshold alerts gave 80 false pages or a 5-minute delay, and never saw the slow burn. Multi-window burn-rate alerts paged once, after 1 minute, and opened a ticket for the slow burn. Page only for urgent, actionable, user-facing symptoms, with a runbook, and let the budget policy decide when to slow down.

## Quiz

1. What is the difference between an SLO and an SLA?
2. Why is "average latency below 200 ms" a weak SLI?
3. What does a burn rate of 14.4× mean over one hour?
4. What is the job of the short window in a burn-rate alert?
5. Name three things Alertmanager does.

<details><summary>Quiz answers</summary>

1. The SLO is the internal target. The SLA is a contract with penalties and is looser, so you miss the SLO before you breach the SLA.
2. Averages hide the tail (Topic 05). Use the share of requests under a threshold.
3. Spending budget 14.4 times faster than sustainable: 2% of the 30-day budget in that hour.
4. It confirms the problem is still happening, so the alert resolves soon after the fix.
5. Grouping, inhibition, silences, routing, deduplication.

</details>

## Runnable code

- [code/slo.ts](code/slo.ts): 30 days of traffic minute by minute with an outage, a slow burn and harmless blips; the error budget and who spent it; burn rates; a weekly budget policy; and threshold alerts against multi-window burn-rate alerts

---

← [OpenTelemetry](../08-opentelemetry/) · [Error Tracking and Profiling](../10-error-tracking-and-profiling/) →
