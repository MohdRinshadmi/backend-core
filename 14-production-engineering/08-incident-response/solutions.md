# Incident Response — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** 30% of incidents are not caused by a change. For them, the rollback either does not happen or does not help, and the long diagnosis remains.

**2.** Detect (8) and acknowledge (7) together are half of the 29 minutes. Faster alerts (burn rate on short windows, canary analysis that stops the rollout) and a working escalation. The deploy to all regions at once also widened the impact (Topic 04).

**3.** One incident in 25 is 4%, above the 90th percentile. Only p99 or the maximum shows it, which is why big incidents are reviewed individually.

## B. Build

**4.** Rolling back is still cheap (6 minutes) and rules out a suspect, so the total is still lower, but the gap shrinks. The policy is good whenever rollbacks are fast and safe.

**5.** `at("status") - start`. Customers often notice before the alert; a fast first status update ("we are investigating") reduces support load.

**6.** For example: security or data loss → SEV1; core function and > 25% of users → SEV1; core function and some users → SEV2; otherwise SEV3. Test the boundaries.

**7.** Contributing factors: all regions deployed at once, no test for gift orders without an address, slow escalation. Actions: deploy in waves with canary analysis, add the test and a contract for the address field, fix the primary's paging setup.

**8.** Ask them to stop and coordinate through the IC: unannounced changes confuse the investigation and can make things worse. Give them a task.

**9.** It blames a person and changes nothing in the system. Ask what made the mistake possible and easy: add a check, a test, a safer default, automation, or a guard rail.

**10.** Review every page: was it urgent, actionable and user-facing? Delete or downgrade noisy alerts, fix recurring causes, and make it a priority before on-call burns out.
