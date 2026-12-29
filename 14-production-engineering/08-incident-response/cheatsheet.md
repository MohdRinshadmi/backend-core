# Incident Response — Cheat Sheet

First 5 minutes:
1. Acknowledge. Is it real? What is the user impact?
2. Declare, pick a severity (higher when in doubt), open the channel, name the IC.
3. What changed in the last hours? Deploys, config, flags, traffic, dependencies, certificates.
4. Mitigate: roll back · flag off · fail over · shift traffic · shed load · scale · block a client.
5. Communicate: status page and stakeholders, then every 30 min (SEV1: every 15).

| Role | Job |
|---|---|
| IC | coordinate, decide, assign, timeline |
| Ops | investigate and act, report to IC |
| Comms | status page, support, stakeholders |
| Scribe | times, actions, decisions |

Status update template:
```
[Investigating | Identified | Monitoring | Resolved] 14:30 UTC
Impact: some customers cannot complete checkout in EU.
What we are doing: rolling back a recent change.
Next update: 15:00 UTC.
```

Postmortem template: summary · impact · timeline · contributing factors · what went well · where we got lucky · action items (owner, due date, ticket).

| Metric | From → to |
|---|---|
| Time to detect | impact start → alert |
| Time to acknowledge | alert → human ack |
| Time to mitigate | impact start → impact stops |
| Time to resolve | impact start → cause fixed |
