# Incident Response — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an incident?
2. What is the difference between mitigation and resolution?
3. What is a postmortem?

## Intermediate

4. What roles do you need in an incident?
5. How do you decide severity?
6. What does blameless mean, and why does it matter?

## Advanced

7. Walk through the first 15 minutes of a SEV1.
8. How do you measure and improve incident response?
9. How do you keep on-call sustainable?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An unplanned event that harms or threatens users or the business.

**2.** Mitigation stops the impact; resolution fixes the cause. Mitigate first.

**3.** A written review after an incident: impact, timeline, contributing factors, what went well, action items.

**4.** Incident commander, operations or subject experts, communications, scribe.

**5.** From user and business impact: share of users, core function or not, data loss, security. Higher when in doubt.

**6.** Focusing on how the system allowed the mistake, not on punishing people. Otherwise people hide information and the same failures repeat.

**7.** Acknowledge, assess impact, declare, name an IC, open a channel; check what changed; mitigate (rollback, flag, failover, shift traffic); post a status update; pull in experts; record the timeline.

**8.** Track detect, acknowledge, mitigate and resolve times as distributions by severity, plus incident counts and causes; review big incidents; complete action items; practise with game days.

**9.** Pages only for urgent, actionable, user-facing problems; runbooks; primary and secondary; rotation large enough; compensation and time off after bad nights; fix noisy alerts as a priority.

</details>
