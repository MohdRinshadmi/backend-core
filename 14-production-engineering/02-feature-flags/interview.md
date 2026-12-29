# Feature Flags — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What problem do feature flags solve?
2. What kinds of flags are there?
3. How do you roll out to 10% of users?

## Intermediate

4. Why include the flag key in the hash?
5. Remote or local evaluation, and why?
6. What should happen when the flag service is down?

## Advanced

7. How do flags and trunk-based development work together?
8. How do you prevent flag debt?
9. Design a feature flag system for 500 services.

---

## Answer sketches

<details><summary>Show</summary>

**1.** They separate deploy from release: code ships off, and turning it on is gradual, targeted and reversible without a deploy.

**2.** Release, ops (kill switches), experiments, permissions.

**3.** Hash a stable ID with the flag key into 0–9999 and enable below 1000.

**4.** So each flag picks a different set of users. Otherwise the same users get every rollout and experiments contaminate each other.

**5.** Local: microseconds, no network in the hot path, and outages of the flag service do not affect requests.

**6.** Nothing visible: SDKs keep the last rules. New instances with no rules use safe code defaults.

**7.** Unfinished work merges to main daily behind a flag that is off, so branches stay short (Module 15, Topic 02).

**8.** Owners and expiry dates, CI warnings, a removal ticket created with each flag, and deletion as part of done.

**9.** A rules store with an audit log and review; a streaming distribution layer (or a relay per cluster); local evaluation in SDKs through a common API (OpenFeature); safe defaults; metrics per flag variant; automatic rollback hooks; expiry tracking.

</details>
