# Topic 07 — Chaos Engineering

> Chaos engineering is testing your beliefs about failure before production tests them for you. You state what should happen when something breaks, break it on purpose in a controlled way, and see whether you were right.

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
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A fire drill.**

Everyone believes they know where the exits are. The drill finds the door that is locked, the stairwell full of boxes, and the floor where nobody heard the alarm. It is announced, it has a person in charge who can stop it, and it starts with one floor before the whole building.

## Not random breaking

The name sounds reckless. The practice is careful, and close to the scientific method:

1. **Define the steady state**: a measurable sign that the system works for users. Orders per minute, p99 latency, error rate. Not CPU.
2. **Hypothesis**: "When X fails, the steady state holds." For example: "If recommendations are slow, checkout p99 stays under 400 ms."
3. **Inject a realistic fault**: latency, errors, a killed instance, a full disk, a lost zone, an expired certificate.
4. **Limit the blast radius**: a share of requests, one instance, one cell (Topic 04), with **abort conditions** that stop the experiment automatically.
5. **Observe**: compare with the steady state. Did the hypothesis hold?
6. **Learn and fix**, then run it again, and eventually automate it.

The goal is not to cause outages. It is to find weaknesses while you are watching, in daylight, with a stop button, instead of at 3 a.m.

## An experiment, end to end

From the script, real HTTP servers: a checkout page calls a recommendations service that "everyone knows" is optional. A fault injector in front of recommendations adds latency or errors to a chosen share of requests.

**Hypothesis**: checkout p99 stays under 400 ms and errors under 1% while recommendations misbehave. **Abort** if more than 5% of requests fail (after at least 40).

Naive checkout (no timeout, an error from recommendations fails the page):

| Fault | Requests | Errors | p99 | Result |
|---|---|---|---|---|
| None (steady state) | 200 | 0 | about 80 ms | holds |
| +800 ms on 10% of recommendation calls | 200 | 0 | **about 850 ms** | **fails** |
| 503 on 10% of recommendation calls | 49 | 5 | about 55 ms | **aborted** |

Resilient checkout (150 ms timeout, empty recommendations on failure):

| Fault | Requests | Errors | p99 | Result |
|---|---|---|---|---|
| None | 200 | 0 | about 80 ms | holds |
| +800 ms on 10% | 200 | 0 | about 190 ms | holds |
| 503 on 10% | 200 | 0 | about 55 ms | holds |

The experiment found two weaknesses in a dependency everyone called optional: no timeout, and no fallback. The abort condition stopped the error experiment after 49 requests, as soon as users started to see failures. The fix (Module 07, Topics 09 and 10) was then confirmed by running the same experiment again.

```ts
async function checkout(cart: Cart) {
  let recommendations: Product[] = [];
  try {
    const r = await fetch(recsUrl, { signal: AbortSignal.timeout(150) });
    if (r.ok) recommendations = await r.json();
  } catch {
    metrics.recsFallback.inc();         // degrade, but count it
  }
  return render(cart, recommendations);
}
```

## What to inject

| Fault | Finds |
|---|---|
| Latency on a dependency | Missing timeouts, pool exhaustion, retry storms |
| Errors from a dependency | Missing fallbacks, bad error handling |
| Kill an instance or pod | Missing replicas, slow startup (Topic 03), sticky sessions, in-flight work lost |
| Lose a zone | Insufficient headroom (Topic 05), zone-pinned state |
| CPU or memory pressure | Bad limits, garbage collection pauses, autoscaling gaps |
| Fill a disk | Logs without rotation, crashes on write |
| Clock skew | Token validation, ordering, leases (Topic 06) |
| DNS failure, expired certificate | Hidden dependencies, missing alerts |
| Dependency returns garbage | Missing validation at boundaries |

Start with the failures that have hurt you or similar systems before. Postmortems (Topic 08) are the best source of experiments.

## Controlling the risk

- **Start small and outside production**: a staging environment, then one production instance, then a share of real traffic.
- **Target precisely**: by request header, by user, by percentage (as the script does with `x-chaos`). Service meshes (Istio, Linkerd) can inject faults for a share of requests without code changes.
- **Abort conditions** on the steady-state metrics, checked automatically. A human watching a dashboard is too slow.
- **A stop button** that removes every fault at once, and is tested.
- **Announce it**: on-call and support know what is happening and who is running it.
- **Avoid peaks** and freeze periods.

## Game days

A game day is a planned session where a team runs one or more experiments together, often a larger scenario (losing a zone, a database failover, a region evacuation, Topic 06). It tests the **people and process** as much as the software: Do alerts fire? Does the runbook work? Who decides? How long do the steps take?

Write down what happened, as you would for an incident, and turn findings into tracked work.

## Continuous chaos

Once experiments are safe and pass, automate them so regressions are caught: a weekly instance kill, latency injection in CI on a staging environment, chaos in a pre-production stage of the pipeline. Netflix's Chaos Monkey (randomly terminating instances during business hours) is the famous example: it made "an instance can die at any time" an assumption every team had to design for.

## In production

- Every critical dependency has a hypothesis about its failure, and an experiment that checks it.
- Experiments have a steady state, a hypothesis, a limited blast radius, automatic abort conditions and an owner.
- Findings are tracked like incident action items.
- Recovery behaviour (failover, restore, scaling) is exercised regularly, not first on the day it is needed.
- Experiments that pass are automated to catch regressions.

## Common mistakes

- Breaking things without a hypothesis or a steady-state metric.
- No abort condition, or one checked by a person.
- Starting with the biggest experiment (a region) instead of the smallest.
- Running experiments nobody is told about.
- Measuring CPU instead of user experience.
- Finding weaknesses and not fixing them.

## Advantages and disadvantages

**Advantages**

- Finds missing timeouts, fallbacks and capacity before real failures do.
- Proves that recovery mechanisms work, and trains people to use them.
- Builds justified confidence instead of hope.

**Disadvantages**

- Real risk to real users, which must be controlled.
- Needs good observability first: you cannot judge an experiment you cannot measure.
- Takes engineering time.

## When to use it, and when not

**Use it when**

- The system has redundancy and fallbacks you rely on but have not seen work.
- You have monitoring of the steady state and the ability to stop quickly.

**Avoid it when**

- Known weaknesses are still unfixed: fix them first, an experiment will only confirm them.
- Observability is missing, or the system is already unstable.

## Interview questions

**What is chaos engineering?** Running controlled experiments that inject realistic failures into a system to check a hypothesis about how it behaves, measured by a steady-state metric that reflects user experience, with a limited blast radius and automatic abort conditions.

**How do you run a chaos experiment safely in production?** Start in staging, then target a small share of traffic or one instance, define abort conditions on user-facing metrics that stop the experiment automatically, have a tested stop button, announce it, and avoid peak hours.

## Exercises

1. Why is "CPU stays under 80%" a poor steady-state metric?
2. Name three weaknesses an instance-kill experiment can reveal.

<details><summary>Answers</summary>

1. It does not say whether users are served well. Users can suffer at low CPU (a blocked dependency), and high CPU can be harmless.
2. Too few replicas, slow startup or cold caches, sticky sessions or in-memory state, lost in-flight work, connection storms on restart.
</details>

## Summary

Chaos engineering states a hypothesis about failure and tests it with a controlled fault. Define a steady state users care about, inject realistic faults with a limited blast radius, and stop automatically when users are affected. In the script, a dependency everyone called optional turned out to have no timeout (+800 ms on 10% of calls pushed checkout p99 to about 850 ms) and no fallback (503s aborted the experiment after 49 requests). With a 150 ms timeout and a fallback, the same experiments held. Grow from staging to production, from one instance to a zone, practise people and process in game days, and automate experiments that pass.

## Quiz

1. What are the steps of a chaos experiment?
2. What makes a good steady-state metric?
3. What is an abort condition?
4. Where do good experiment ideas come from?
5. What is a game day?

<details><summary>Quiz answers</summary>

1. Define steady state, state a hypothesis, inject a fault with a limited blast radius, observe, learn and fix, repeat and automate.
2. It reflects user experience (orders per minute, error rate, latency), and is measured continuously.
3. A threshold on the steady-state metrics that stops the experiment automatically.
4. Past incidents, postmortems, dependencies you call optional, and recovery mechanisms you have never seen work.
5. A planned team session running experiments or scenarios to test software, alerts, runbooks and people together.

</details>

## Runnable code

- [code/chaos.ts](code/chaos.ts): A checkout service and a recommendations service, a fault injector, a hypothesis with an abort condition, and the experiment run against a naive and a resilient checkout

---

← [Disaster Recovery](../06-disaster-recovery/) · [Incident Response](../08-incident-response/) →
