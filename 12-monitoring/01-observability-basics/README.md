# Topic 01 — Observability Basics

> Monitoring tells you that something is wrong. Observability lets you find out why, including for problems nobody thought of in advance.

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

**A doctor examining a patient.**

The thermometer shows 39 °C (**metric**). It says *that* something is wrong, cheaply and at a glance, but not what.

The patient's diary says what happened and when: "Tuesday, ate mussels. Wednesday, headache" (**logs**).

An X-ray shows *where* in the body the problem is, for this one patient (**trace**).

And a good medical record lets the doctor ask questions nobody planned: "Do all patients with this fever share something? Age? A restaurant? A medication?" (**wide events**). That is how outbreaks are found.

## The problem

At 14:05, checkout becomes slow. The dashboard shows it: the p99 latency jumped from 135 ms to 2.2 s. Now what?

- Is it all customers, or some?
- Is it all servers, or the new version?
- Is it the database, the payment provider, or our code?

If your data can only answer the questions you thought of when you built the dashboard, you are guessing. Systems fail in new ways every time: a new version, a new customer with unusual data, a partner change. **Observability** means you can ask new questions of the data you already have, without shipping new code first.

## The signals

| Signal | What it is | Answers | Cost |
|---|---|---|---|
| **Metrics** | Numbers aggregated over time: counts, sums, histograms | *Is* something wrong? How much, since when? | Very low, fixed per series |
| **Logs** | Records of single events, with text and fields | What exactly happened in this case? | Grows with traffic |
| **Traces** | The path of one request through every service, with timing | *Where* did the time go, which call failed? | Grows with traffic and depth, usually sampled |
| **Profiles** | Where CPU time and memory go in the code | *Which function* is expensive? | Low with continuous sampling (Topic 10) |

They are not alternatives. Each answers a different question, and the best setups link them: a spike on a graph links to example traces, a trace links to its logs.

## One incident, four lenses

The script simulates 10 minutes and 30,000 requests. From minute 5, a new version (v2) runs on 10% of the pods. It loads large carts with a slow query.

**Metrics** show the problem at once:

```
p99 of /checkout per minute (ms)
0:135  1:134  2:135  3:133  4:135  5:2207  6:2150  7:2142  8:2157  9:2066
```

But the metric has no version and no customer in it. It cannot say more.

**A trace** of one slow request shows where the time went:

```
auth               2 ms  █
db: load cart   2112 ms  ██████████████████████████████████████████
payment API       88 ms                                            ██
```

The database query, not the payment provider. But it is one request. Is it typical?

**Wide events**, one rich record per request with many fields, answer the question nobody planned. Compare the slow requests with all requests:

| Field | Among slow requests | Among all |
|---|---|---|
| `version=v2` | **100%** | 10% |
| `cartSize=large` | **100%** | 30% |
| `endpoint=/checkout` | 53% | 20% |

Only v2, only large carts, every customer and region. Roll back v2, then fix the query. Tools like Honeycomb call this "BubbleUp". You can do it with any store of structured events.

## What each signal costs

From the script, for those 10 minutes:

| Signal | Storage |
|---|---|
| Metrics | 5.6 KB |
| Logs (one JSON line per request) | 3.9 MB |
| Traces (10% sampled) | 1.1 MB |

Metrics cost the same at 10 or 10 million requests per second. Logs and traces grow with traffic. This is why each signal has its place:

- **Alerts and dashboards on metrics**: always complete, cheap to keep for a year (Topics 04 to 06).
- **Detail from logs and traces**: kept for days or weeks, sampled when traffic is large (Topics 02, 03, 07).

The trap of metrics is the opposite: each label value creates a new series. A metric labelled with the customer ID costs as much as a log (Topic 04).

## Monitoring and observability

| Monitoring | Observability |
|---|---|
| Watches known failure modes | Lets you investigate unknown ones |
| "Is the error rate above 1%?" | "What do the failing requests have in common?" |
| Dashboards built in advance | Questions asked afterwards |
| Needed | Also needed |

You need both. Monitoring wakes you up (Topic 09). Observability gets you back to sleep.

## Instrument once, at the right places

Every service should produce, from day one:

- **For every request**: one structured event with route, status, duration, version, region, and the IDs that matter to your business (customer, plan, order size). Not one log line per function call.
- **Metrics** for rate, errors and duration per endpoint (the RED method, Topic 06), and for the resources it uses (pools, queues).
- **Trace context** passed to every call it makes (Topic 07).
- **The same names everywhere**: `service.name`, `http.route`, `deployment.environment`. OpenTelemetry's semantic conventions give you a standard (Topic 08).

## In production

- **Start with what you would ask during an incident**, and make sure the data can answer it.
- **Link the signals**: put the trace ID in every log line, and example trace IDs on metrics (exemplars).
- **Budget the cost**: decide what is kept, how long, and what is sampled. Observability bills grow silently with traffic.
- **Use it in calm times**: look at traces of normal requests. You learn what normal looks like before you need to.

## Common mistakes

- Only metrics: you know something is wrong, but cannot find out why.
- Only logs: you can find anything, if you already know what to search for, and the bill is huge.
- Logs as free text that cannot be filtered or grouped (Topic 02).
- Customer IDs as metric labels.
- Every service names the same thing differently, so nothing can be joined.
- Dashboards nobody looks at until the incident, when nobody understands them.

## Advantages and disadvantages

**Advantages**

- Problems are found and explained in minutes instead of hours.
- New failure modes can be investigated without new code.
- Releases become safer, because their effect is visible.

**Disadvantages**

- Instrumentation, storage and tools cost money, growing with traffic.
- Many signals, tools and names to keep consistent.
- Data about users is data you must protect (Topic 02).

## When to use it, and when not

**Use it when**

- Anything in production that users depend on. Distributed systems especially: without traces, a slow request across five services is a mystery.

**Avoid it when**

- Heavy tracing and wide events for a small internal script. Logs and a few metrics are enough, as long as they are structured.

## Interview questions

**What are the three pillars of observability, and what is each for?** Metrics show that something is wrong and how much, cheaply. Logs record what happened in single events. Traces show where time went in one request across services. Profiles are often added as a fourth. They answer different questions and work best linked together.

**What is the difference between monitoring and observability?** Monitoring checks for known failure modes with predefined dashboards and alerts. Observability means the data is rich enough to answer new questions about unknown failures without changing the code.

## Exercises

1. The p99 of an endpoint doubled. Which signal do you look at next, and why?
2. Why does a metric labelled with `user_id` cost as much as a log?

<details><summary>Answers</summary>

1. Traces of slow requests, to see where the time goes. Then wide events or logs, to find what the slow requests have in common.
2. Each label value creates its own time series. With one series per user, the number of series grows with users, like log lines grow with events.
</details>

## Summary

Metrics are cheap, complete aggregates that show that something is wrong. Logs record single events. Traces show where time went in one request across services. Profiles show which code is expensive. Wide events, rich records per request, let you ask questions nobody planned, which is the heart of observability. Metrics cost the same at any traffic, logs and traces grow with it. Alert on metrics, investigate with traces and events, link the signals with trace IDs, and use the same names everywhere.

## Quiz

1. Which signal answers "is something wrong?" most cheaply?
2. Which signal answers "where did the time go?"
3. What is a wide event?
4. Why are logs and traces often sampled, but metrics not?
5. What links a log line to a trace?

<details><summary>Quiz answers</summary>

1. Metrics.
2. A trace.
3. One structured record per unit of work (a request), with many fields, so it can be filtered and grouped by any of them later.
4. Their cost grows with traffic. Metrics cost a fixed amount per series, whatever the traffic.
5. The trace ID, written into every log line.

</details>

## Runnable code

- [code/signals.ts](code/signals.ts): One incident seen through a metric, a trace and wide events that find the cause, and what each signal costs to store

---

← [Module index](../) · [Structured Logging](../02-structured-logging/) →
