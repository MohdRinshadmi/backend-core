# Incident Response — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. "What changed?" page
Collect deploys, configuration pushes, flag changes and infrastructure changes into one timeline, filterable by service, for the last 24 hours.

**Hint:** most tools have webhooks or audit logs; normalise them into (time, service, kind, who, what).

## 2. Timeline bot
Write a chat bot that records messages marked with a keyword into a timeline, with times, and exports it into a postmortem template.

## 3. Incident statistics
Given a year of incidents (start, detect, mitigate, resolve, severity), produce distributions per quarter and severity, and the share caused by changes.

## 4. Tabletop exercise
Write a scenario (a regional database failure at peak) with injects every 10 minutes, and run it with a team as a discussion, without touching systems.
