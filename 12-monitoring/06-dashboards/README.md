# Topic 06 — Dashboards

> A good dashboard answers "is it all right?" in five seconds, and "where is it not?" in the next thirty. Most dashboards answer neither, because they show everything.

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
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**The dashboard of a car.**

It shows few things, big: speed, fuel, temperature, and warning lights. Nobody wants the injection timing of each cylinder while driving. The mechanic has a diagnostic computer for that (**overview first, detail on demand**).

The fuel gauge is a resource: how full is it (**utilization**)? The engine light says something is wrong with the ride itself (**errors**). And a car can drive perfectly at 90% of its top speed on an empty road, but in a traffic jam a lane at 95% capacity stops completely (**saturation**).

A trip computer that shows only "average speed today: 48 km/h" hides that you stood still for half an hour (**averaging over long steps**).

## What a dashboard is for

| Dashboard | Reader | Question |
|---|---|---|
| **Service overview** | On-call, the team | Is my service healthy? Since when not? |
| **Drill-down** | Whoever investigates | Which route, pod, dependency? |
| **Platform** (cluster, database) | Platform team | Are shared resources running out? |
| **Business** | Product, management | Orders, sign-ups, revenue per minute |

One dashboard for every purpose serves none. Start from the question, not from the metrics that happen to exist.

## RED: for anything that serves requests

For each service and each route:

- **R**ate: requests per second.
- **E**rrors: failed requests, as a share.
- **D**uration: latency percentiles (Topic 05).

From the script, 10 minutes of traffic:

| Route | req/s | Errors | p50 | p99 |
|---|---|---|---|---|
| **all routes** | 200 | **0.47%** | 34 ms | 359 ms |
| /products | 140 | 0.29% | 28 ms | 185 ms |
| /search | 40 | 0.32% | 63 ms | 423 ms |
| /cart | 16 | 0.35% | 42 ms | 276 ms |
| **/checkout** | 4 | **8.96%** | 207 ms | 1,326 ms |

The total looks fine. Almost one checkout in ten fails, and checkout is where the money is. Busy routes drown quiet ones in every total. Always show RED **per route**, and put the important routes at the top.

```promql
sum by (route) (rate(http_requests_total[5m]))                                         # Rate
sum by (route) (rate(http_requests_total{status=~"5.."}[5m])) / sum by (route) (rate(http_requests_total[5m]))   # Errors
histogram_quantile(0.99, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))                     # Duration
```

## USE: for every resource

For each resource a service depends on:

- **U**tilization: how busy is it? (Share of time, or share of capacity in use.)
- **S**aturation: how much work is waiting for it? (Queue length, wait time.)
- **E**rrors: how often does it fail? (Timeouts, refusals.)

From the script, a pool of 10 database connections, 20 ms per query:

| Utilization | Average wait | p99 wait | Timeouts |
|---|---|---|---|
| 50% | 0.1 ms | 5 ms | 0 |
| 70% | 1.4 ms | 21 ms | 0 |
| 85% | 7.3 ms | 53 ms | 0 |
| 95% | 27.3 ms | 136 ms | 0 |
| 99% | 114.5 ms | 376 ms | 0 |
| **105%** | 934 ms | 1,000 ms | **8,455** |

Waiting grows slowly, then explodes as utilization approaches 100%. Queueing theory says the wait grows with ρ / (1 − ρ): at 50% that is 1, at 95% it is 19, at 99% it is 99. Past 100%, the queue grows until requests give up. This is why utilization alone is a poor alarm, and why **saturation is the signal that something is about to hurt**.

Resources worth a USE row in a Node service:

| Resource | Utilization | Saturation | Errors |
|---|---|---|---|
| CPU | usage / request | throttled periods (Module 11, Topic 06) | — |
| Event loop | busy share | **event loop lag** | — |
| Memory | heap and RSS / limit | GC time | OOMKills |
| DB connection pool | in use / size | **waiting acquires**, wait time | acquire timeouts |
| Outgoing HTTP | sockets in use | queued requests | timeouts, 5xx |
| Job queue | busy workers / workers | **age of oldest job** (Module 09, Topic 09) | dead letters |

## The four golden signals

Google's SRE book names four: **latency, traffic, errors, saturation**. They are RED plus saturation. If you watch only four things per service, watch these.

## A layout that works

```
┌ Row 1: Is it OK?  SLO status · request rate · error % · p99 · (deploy markers on all graphs)
├ Row 2: Per route: RED for the most important routes, the rest in a table
├ Row 3: Resources: CPU, memory, event loop lag, pool use and waits (USE)
├ Row 4: Dependencies: database, cache, partner APIs, as seen from this service
└ Row 5: Business: orders, payments, sign-ups per minute
```

- **Deploys and incidents as annotations** on every graph. "It started at 14:05" becomes "it started with deploy 3f9c2a1".
- **Units on every axis**, and the same units everywhere (seconds, not a mix with milliseconds).
- **Thresholds drawn on the graph**: the SLO line on the latency graph.
- **Variables** for environment, cluster and service, so one dashboard serves all services built the same way.
- **Links** from each panel to the drill-down, to logs and to traces of that time range.

## How graphs lie

From the script, one hour with a 30-second spike to 40% errors:

| Graph step (the zoom level that usually brings it) | Highest point |
|---|---|
| 10 s (last hour) | 40.0% |
| 1 min (last 6 hours) | 20.1% |
| 5 min (last day) | 4.2% |
| 30 min (last week) | **0.9%**: looks like nothing happened |
| 30 min, but **max** per step instead of average | 40.0% |

When you zoom out, Grafana asks for fewer points, and each point averages more time. Spikes are flattened away. In a weekly review, last Tuesday's outage is invisible.

- Use `max_over_time` or a `max` aggregation when you look for peaks.
- In Grafana, use `$__rate_interval` in `rate()`, so the window follows the step.
- Other traps: averaged percentiles (Topic 05), stacked graphs read as separate lines, a y-axis that does not start at zero, and 200 pod lines in one panel ("spaghetti") that nobody can read. Show the max and the median of the pods instead, or a heatmap.

## Dashboards as code

Dashboards that are clicked together drift, break, and cannot be reviewed. Keep them in git as Grafana JSON, or generate them (Grafonnet, the Grafana Terraform provider), from one template per service type. Every new service gets the same dashboard for free, and an improvement reaches all of them.

## In production

- **One standard dashboard per service**, generated, with RED per route, USE for its resources and its dependencies.
- **A short list of dashboards for on-call**, linked from every alert (Topic 09).
- **Delete dashboards nobody opens.** Grafana shows view counts.
- **Look at them in calm times.** You learn what normal looks like, and find the broken panels before the incident.

## Common mistakes

- Only totals, which hide the small route that matters most.
- Utilization without saturation: CPU at 70% "looks fine" while requests queue.
- Fifty panels on one page, half of them without units.
- Weekly views averaged so coarsely that outages disappear.
- No deploy markers, so every investigation starts with "what changed?".
- Dashboards as the alerting system: somebody has to be looking.

## Advantages and disadvantages

**Advantages**

- RED, USE and golden signals give a complete, compact picture.
- Standard dashboards make every service readable by everyone.
- Annotations and links shorten the path from symptom to cause.

**Disadvantages**

- Dashboards only show what someone chose in advance.
- Easy to build, hard to keep useful: they rot without owners.
- Graphs can mislead through aggregation and zoom.

## When to use it, and when not

**Use it when**

- Every service and every shared resource needs a standard overview.

**Avoid it when**

- Replacing alerts with dashboards, or investigating new questions with dashboards alone. Alerts wake people (Topic 09), and new questions need traces and events (Topic 01).

## Interview questions

**What would you put on a service dashboard?** RED per route (rate, errors, latency percentiles), USE for its resources (CPU, memory, event loop lag, connection pools, queues), its dependencies as seen from the service, a few business numbers, and deploy annotations, with the most important information at the top.

**Why is utilization not enough to monitor a resource?** Wait times grow non-linearly as utilization approaches 100%. At 95% utilization, requests can already queue badly. Saturation, the amount of work waiting, shows the pain directly.

## Exercises

1. The overall error rate is 0.5%. Can you conclude that all routes are healthy?
2. A pool is at 90% utilization. Why is that a problem even without errors?

<details><summary>Answers</summary>

1. No. A small route with a high error rate barely moves the total. Look per route.
2. Waiting grows as ρ / (1 − ρ): at 90%, nine times the work units wait, and a small spike pushes it over 100%, where timeouts start.
</details>

## Summary

A dashboard should answer "is it OK?" at a glance and lead to "where not?". Use RED (rate, errors, duration) per route for services, because totals hide the routes that matter. Use USE (utilization, saturation, errors) for resources, because waits explode near full utilization and saturation shows it first. The golden signals are RED plus saturation. Lay out from summary to detail, with deploy markers, units, thresholds and links. Beware graphs that average spikes away when zoomed out, and keep dashboards as code.

## Quiz

1. What do R, E and D stand for?
2. What do U, S and E stand for?
3. Why does a 30-second spike vanish in a weekly view?
4. Name three resources of a Node service and their saturation signal.
5. Why add deploy annotations to graphs?

<details><summary>Quiz answers</summary>

1. Rate, errors, duration.
2. Utilization, saturation, errors.
3. Each point of a weekly view averages a long step, like 30 minutes, which dilutes the spike to almost nothing.
4. Event loop (lag), connection pool (waiting acquires), job queue (age of the oldest job), CPU (throttling).
5. To see at once whether a change in a graph started with a deploy.

</details>

## Runnable code

- [code/dashboards.ts](code/dashboards.ts): RED per route against one total, a connection pool whose waits explode near full utilization, and a spike that vanishes when the graph step grows

---

← [Histograms and Percentiles](../05-histograms-and-percentiles/) · [Distributed Tracing](../07-distributed-tracing/) →
