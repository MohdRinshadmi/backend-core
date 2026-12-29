# Topic 08 — Incident Response

> During an incident, the goal is to stop the harm, not to understand it. Understanding comes after, in the postmortem, when nobody is losing money by the minute.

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

**A fire brigade.**

Firefighters arriving at a burning house put out the fire first. Fire investigators work out why it started the next day. On site, one person commands, everyone else has a clear job, and the commander does not hold a hose. Afterwards, the report is used to change building codes, not to punish the family.

## What an incident is

An **incident** is an unplanned event that harms users or the business, or threatens to: an outage, degraded performance, data loss, a security breach. It is detected by alerts (Module 12, Topic 09), by customers, or by staff.

Incident response is the process from detection to recovery, and the learning afterwards. It has to be decided **before** incidents happen, because at 3 a.m. nobody designs processes well.

## Severity

A shared scale decides who is woken up, who is informed, and how fast:

| Level | Meaning | Example | Response |
|---|---|---|---|
| SEV1 | Critical: most users or core function down, data loss, security breach | Checkout down everywhere | All hands, page now, executives and status page informed |
| SEV2 | Major: core function degraded or down for some users | Checkout failing in one region | Page on-call, incident commander, status page |
| SEV3 | Minor: non-core feature, workaround exists | Recommendations missing | Business hours, ticket |

Rules: when in doubt, choose the higher severity and lower it later. Declaring an incident should be cheap and blameless; a declared incident that turns out to be small costs little, an undeclared big one costs a lot.

## Roles

For anything above minor, separate the jobs:

| Role | Does | Does not |
|---|---|---|
| **Incident commander (IC)** | Coordinates, decides, keeps the timeline, assigns tasks, calls for help | Debug. The IC who starts reading logs stops commanding |
| **Operations / subject experts** | Investigate and change the system, under the IC's direction | Make changes without telling the IC |
| **Communications** | Status page, support, stakeholders, at a regular rhythm | Speculate about causes in public |
| **Scribe** (often the IC in small teams) | Records actions and decisions with times | |

One incident channel, one call, one IC. Everybody else who wants to help asks the IC first. Hand over the IC role explicitly when shifts change.

## Mitigate first

The single most important habit. **Mitigation** stops the harm: roll back, turn off a flag (Topic 02), fail over (Topic 06), shed load, scale up, block a bad client. **Resolution** fixes the cause. They are different steps, and mitigation comes first, even before you understand the problem.

From the script, 1,000 simulated incidents: 70% caused by a recent change; a rollback takes 6 minutes; finding the root cause takes a median of 40 minutes, then 15 more to fix forward:

| Policy | Median impact | p90 | Total |
|---|---|---|---|
| Diagnose first, then fix | 54 min | 127 min | 1,205 hours |
| **Roll back recent changes first** | **6 min** | 76 min | **426 hours** |

139 rollbacks did not help, because the change was innocent. Each cost 6 minutes and ruled out a suspect. That is a good trade.

Questions to ask in the first minutes:

1. What changed? (deploys, configuration, flags, traffic, dependencies, certificates, the calendar)
2. Can we undo it?
3. Can we shift traffic away from the broken part?
4. Can we turn the broken part off?

Make mitigation easy **before** incidents: one-click rollbacks, kill switches, failover runbooks, a change log that shows everything that changed in the last hours.

## The timeline

Record events with times as they happen. From the script, a timeline built from alerts, pages, deploys and chat:

```
14:02  deploy    checkout v2.31.0 rolled out to all regions
14:09  metric    checkout error rate leaves its normal band (first user impact)
14:17  alert     SLO burn-rate alert fires: checkout availability
14:17  page      primary on-call paged
14:22  page      no acknowledgement after 5 min: secondary paged
14:24  ack       secondary acknowledges
14:27  declare   SEV2 declared, incident channel opened, incident commander assigned
14:31  action    rollback of checkout v2.31.0 started
14:38  mitigated error rate back to normal
15:50  resolved  root cause found: null shipping address for gift orders; fix deployed with a test
```

| Duration | Minutes | What would shorten it |
|---|---|---|
| Time to detect (impact → alert) | 8 | Better alerts, canary analysis (Module 11, Topic 09) |
| Time to acknowledge | 7 | Escalation that works, a reachable on-call |
| **Time to mitigate** (impact → mitigated) | **29** | Faster rollback, "what changed" visible at once |
| Time to resolve | 101 | Users did not wait for it |

Users were affected for 29 minutes, not 101. That is the number to improve.

## Measuring incidents

Teams track time to detect, acknowledge, mitigate and resolve. Be careful with averages ("MTTR"). From the script, a quarter with 25 incidents, one of which was a 10-hour regional outage:

| | Mean | Median | p90 |
|---|---|---|---|
| This quarter | 47 min | 24 min | 38 min |
| Previous quarter | 43 min | 35 min | 77 min |

The mean says things got worse; the median and p90 say most incidents got shorter. Neither shows the 10-hour outage. Incident durations have long tails, so averages are dominated by one event and tell you little. Look at the distribution, count incidents by severity, and review the large ones one by one.

## Postmortems

After every significant incident, write a **postmortem** (or "incident review"), within days:

- **Summary**: what happened, impact (users, duration, money, data), severity.
- **Timeline**: from the first trigger, with times.
- **Contributing factors**: plural. Complex systems fail from several conditions together: the change, the missing test, the alert that was too slow, the rollback that needed a manual step.
- **What went well**, and what was lucky.
- **Action items**: specific, owned, with due dates, tracked like any other work. Prefer ones that remove whole classes of problems (automatic canary analysis) over ones that rely on people being careful ("be more careful with gift orders").

**Blameless** means focusing on how the system allowed the mistake, not on who made it. People who fear blame hide information, and then the same incident happens again. "Why did a person think this was the right action, given what they knew?" leads to better fixes than "who did this?".

The "five whys" can help, but a single chain of causes oversimplifies. Ask "how did this happen?" several times along different branches.

## On-call

- A rotation with a primary and a secondary, handovers, and an escalation path that is tested.
- Pages only for urgent, actionable problems that hurt users (Module 12, Topic 09). Everything else is a ticket.
- Runbooks linked from each alert: what it means, how to check, how to mitigate.
- Sustainable load: track pages per shift, and fix the sources of noisy pages. Exhausted on-call engineers make incidents longer.

## In production

- Severity levels, roles and the first steps are written down and known before incidents.
- Declaring an incident is cheap and encouraged.
- Mitigation tools (rollback, flags, failover, traffic shifting) are one action away, and "what changed" is visible in one place.
- Timelines are recorded during the incident.
- Blameless postmortems for every SEV1 and SEV2, with tracked action items.
- Incident data is reviewed as distributions and by severity, not only as averages.

## Common mistakes

- Debugging for an hour before trying a rollback.
- No incident commander, or an IC who is also debugging.
- Changes made in parallel by several people without telling anyone.
- Silent status page while customers are on social media.
- Postmortems that blame a person, or end with "be more careful".
- Action items that are never done.
- Judging progress by mean time to recovery.

## Advantages and disadvantages

**Advantages**

- Shorter impact: mitigation in minutes instead of hours.
- Calm, coordinated response instead of chaos in a chat channel.
- Each incident makes the system stronger.

**Disadvantages**

- Process overhead for small incidents (keep it proportional to severity).
- On-call is a burden that must be shared and limited.

## When to use it, and when not

**Use it when**

- Any service that users depend on. Start simple: a severity scale, an IC role, a postmortem template.

**Avoid it when**

- Not avoidable, but scale it: a two-person team does not need four roles, it needs one person deciding and one person acting.

## Interview questions

**What is the difference between mitigation and resolution?** Mitigation stops the impact on users, often without understanding the cause: roll back, disable a flag, fail over, shed load. Resolution fixes the underlying cause. During an incident, mitigation comes first.

**What makes a good postmortem?** It is blameless, has a precise timeline and the real impact, looks for several contributing factors rather than one root cause, notes what went well and what was lucky, and produces specific, owned, tracked action items that remove classes of failure.

## Exercises

1. An alert fires at 09:10. Users were affected from 09:02. The fix is live at 09:40, and the root cause is understood at 11:00. What are time to detect, time to mitigate and time to resolve?
2. Why should the incident commander not debug?

<details><summary>Answers</summary>

1. Detect: 8 minutes. Mitigate: 38 minutes (if the fix stopped the impact). Resolve: 118 minutes, if resolution means the cause is understood and fixed.
2. Debugging takes all attention. Nobody is then coordinating, communicating, tracking time or seeing the bigger picture.
</details>

## Summary

An incident is unplanned harm to users. Decide severity levels, roles and first steps in advance. During the incident, one incident commander coordinates, and the team **mitigates first**: in 1,000 simulated incidents, rolling back recent changes first cut median impact from 54 to 6 minutes and total impact by about two thirds. Record a timeline: in the example users were affected for 29 minutes while the root cause took 101. Do not judge progress by averages; one 10-hour outage moves the mean while the median and p90 improve. Afterwards, write blameless postmortems with several contributing factors and tracked action items, and keep on-call sustainable.

## Quiz

1. What are the usual severity levels?
2. What does the incident commander do?
3. What should you ask first in an incident?
4. Why are averages poor incident metrics?
5. What does blameless mean?

<details><summary>Quiz answers</summary>

1. SEV1 critical, SEV2 major, SEV3 minor (names vary).
2. Coordinates: decides, assigns tasks, keeps the timeline, ensures communication, calls for help. Does not debug.
3. What changed, and can we undo it?
4. Durations have long tails, so one big incident dominates the mean.
5. Looking at how the system allowed a mistake, not punishing the person who made it, so people share what they know.

</details>

## Runnable code

- [code/incidents.ts](code/incidents.ts): Mitigate first against diagnose first over 1,000 incidents, a timeline built from raw events with its durations, and why mean time to recovery misleads

---

← [Chaos Engineering](../07-chaos-engineering/) · [Module index](../) →
