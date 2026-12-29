# Topic 02 — Feature Flags

> A feature flag separates deploying code from releasing it. The code ships switched off, and turning it on becomes a decision you can make for 1% of users, undo in seconds, and make without a deploy.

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

**Light switches with a dimmer, in a house already wired.**

The electrician (the deploy) installs the wiring and the lamps once. Whoever lives there turns each light on, dims it, or turns it off, without calling the electrician again. If a lamp flickers, you flip its switch, you do not rip out the wiring.

## What a flag is

A flag is a named decision evaluated at runtime:

```ts
if (flags.isEnabled("new-checkout", { userId: user.id, country: user.country, plan: user.plan })) {
  return newCheckout(cart);
}
return oldCheckout(cart);
```

The rules (who gets `true`) live outside the code, in a flag service, and change without a deploy. Module 11, Topic 09 shows where this fits among release strategies: deploy and release become separate decisions.

## Kinds of flags

| Kind | Purpose | Lifetime | Example |
|---|---|---|---|
| **Release** | Ship unfinished or risky code switched off, then ramp up | Days to weeks, then delete | `new-checkout` |
| **Ops / kill switch** | Turn off an expensive or failing part under pressure | Long-lived | `disable-recommendations` |
| **Experiment** | A/B test: compare variants on a metric | Until the result is clear | `checkout-button-color` |
| **Permission / entitlement** | Who may use what (beta users, a paid plan) | Long-lived | `bulk-export` |

They need different care. Release flags must die soon. Kill switches must be tested, because they are only used in emergencies. Permission flags are really authorization (Module 02, Topic 11) and often belong in the product's data, not in a flag tool.

## Stable bucketing

A percentage rollout must give **each user the same answer every time**. From the script, a 10% rollout, 1,000 users with 20 page views each:

| Evaluation | Users who saw both the old and the new checkout |
|---|---|
| `Math.random() < 0.1` on each request | **876** |
| `hash(flag + ":" + userId) % 10000 < 1000` | **0** |

A coin flip per request means the cart page and the payment page disagree, and every user gets both versions. Hash a stable identifier (user, account, device) into a bucket from 0 to 9,999, and compare the bucket with the percentage.

```ts
const bucket = (flag: string, id: string) =>
  createHash("sha256").update(`${flag}:${id}`).digest().readUInt32BE(0) % 10_000;
const enabled = (flag: string, id: string, percent: number) => bucket(flag, id) < percent * 100;
```

Pick the identifier on purpose: per user for most features, per account for B2B (everyone in a company sees the same thing), per device for logged-out traffic.

## Ramping up

A rollout goes 1% → 5% → 25% → 50% → 100%. With hash buckets, a bigger percentage is a bigger range, so the users who had the feature keep it. From the script, 10,000 users:

| Assignment at each step | Users who had the feature and then lost it |
|---|---|
| A new random draw | **1,750** |
| Hash buckets | **0** |

## Salt per flag

If every flag hashes only the user ID, bucket 0 to 999 is the **same 1,000 users** for every flag. From the script, two experiments, each on 10%:

| Hash input | Users of the first experiment who are also in the second |
|---|---|
| `hash(user)` | **1,011 of 1,011** |
| `hash(flag:user)` | 94 of 984, about 10%, as chance would have it |

With one shared hash, the same unlucky users get every risky change, and experiment results contaminate each other. Include the flag key (or a per-flag salt) in the hash.

## Evaluate locally

A flag check is in the hot path of every request. Two ways to evaluate:

| | Remote | Local |
|---|---|---|
| How | An HTTP call to the flag service per evaluation | The SDK downloads the rules (streaming or polling) and evaluates in-process |
| Latency | A network round trip, per flag | Microseconds |
| Flag service down | Every check waits for the timeout | The last rules keep working |

From the script, the flag service is down for 60 s, at 200 requests per second with 3 flags per request:

| Evaluation | Affected requests |
|---|---|
| Remote, 1 s timeout | **12,000**, each slowed by 3 s, all on code defaults |
| Local, rules cached | **0** |

Rules for evaluation:

- Evaluate locally, with rules kept in memory. Server-side SDKs (LaunchDarkly, Unleash, Flagsmith, OpenFeature providers) do this.
- The **code default** must be the safe value, usually off. It is what runs when the SDK has never loaded any rules (a fresh pod while the flag service is down).
- Flags for browsers and mobile apps are evaluated on the server (or by an edge proxy), so the rules and the user list are not shipped to every client.

## Kill switches

From the script, a flagged feature fails 20% of its requests, on for 50% of 100 requests per second. The alert fires after 3 minutes:

| Fix | Failed checkouts |
|---|---|
| Roll back with a deploy (12 minutes) | 9,000 |
| Flip the kill switch (30 seconds) | **2,100** |

Most of the remaining damage is the time to notice. Connect flags to monitoring: some tools turn a flag off on their own when error rates on the flagged path go up.

## Flag debt

Every flag is a branch in the code, and flags combine. From the script: 10 live flags give 1,024 combinations, 20 give over a million, and nobody tests them all. Flags left in place for years also become traps: someone flips an old flag and runs code paths that have not worked for a year.

- Give each release flag an **owner and an expiry date**, and make the tool or CI warn when it passes.
- Remove the flag (and the dead branch) as soon as it is at 100% and stable. A ticket to remove it is created together with the flag.
- Test the important combinations: both sides of each new flag, in unit tests (Module 13, Topic 02).

## In production

- Flags are evaluated locally from cached rules, with safe code defaults.
- Rollouts use stable hashing with the flag key, on a chosen identifier.
- Every flag change is audited (who, when, from what to what), and appears on dashboards next to the metrics.
- Changes to rules go through the same care as configuration (Topic 01): reviewed, gradual, reversible.
- Release flags have owners and expiry dates. Removing them is part of the definition of done.

## Common mistakes

- `Math.random()` for a percentage rollout.
- The same hash for every flag.
- A network call per flag evaluation.
- An unsafe code default (on, when the flag service is unreachable).
- Flags that are never removed.
- Permission logic in a release flag tool, without the checks authorization needs.
- Kill switches that have never been tested.

## Advantages and disadvantages

**Advantages**

- Deploy any time, release when ready. Trunk-based development with unfinished work (Module 15, Topic 02).
- Gradual exposure and instant rollback without a deploy.
- Experiments and targeted betas.

**Disadvantages**

- More code paths, harder to reason about and to test.
- A new runtime dependency (the flag service) and its failure modes.
- Debt, unless flags are removed on schedule.

## When to use it, and when not

**Use it when**

- A change is risky, large, or needs a gradual or targeted release.
- You need an emergency off switch for an expensive feature.
- You want to measure the effect of a change.

**Avoid it when**

- A small, safe change: just deploy it.
- Database schema changes: a flag cannot undo a migration (Module 04, Topic 09). Use expand and contract, then flag the code that uses the new schema.

## Interview questions

**How do you roll out a feature to 10% of users so each user always sees the same version?** Hash a stable identifier together with the flag key into a bucket from 0 to 9,999, and enable the feature when the bucket is below 1,000. Increasing the percentage only adds users, and each flag picks a different 10%.

**What happens to your flags when the flag service is down?** With local evaluation, nothing: the SDK keeps evaluating with the last rules it has. A brand-new instance that never loaded rules falls back to the code defaults, so those must be the safe values.

## Exercises

1. Why must the flag key be part of the hash?
2. A B2B customer complains that half their team sees a new UI. What is wrong?

<details><summary>Answers</summary>

1. Otherwise the same users fall into the low buckets of every flag and get every rollout and every experiment.
2. The flag is bucketed by user instead of by account. Hash the account ID.
</details>

## Summary

A flag decides at runtime who gets new code, so deploying and releasing become separate. Bucket users with a hash of the flag key and a stable ID: a coin flip per request showed both versions to 876 of 1,000 users, and a fresh random draw at each ramp step took the feature away from 1,750 users. Without the flag key in the hash, the same users land in every experiment. Evaluate locally from cached rules: a 60 s flag-service outage slowed 12,000 requests with remote checks and none with local ones. A kill switch cut a bad feature's damage from 9,000 to 2,100 failed checkouts. Remove release flags quickly: their combinations grow as 2ⁿ.

## Quiz

1. Name the four kinds of flags.
2. Why does hash bucketing make ramps safe?
3. What should the code default of a flag be?
4. Why evaluate flags locally?
5. What is flag debt, and how do you limit it?

<details><summary>Quiz answers</summary>

1. Release, ops (kill switch), experiment, permission.
2. A bigger percentage is a bigger range of buckets, so everyone who had the feature keeps it.
3. The safe behaviour, usually off.
4. No network call in the hot path, and the flag service going down does not affect requests.
5. Old flags that multiply code paths and hide dead code. Owners, expiry dates, and removal as part of done.

</details>

## Runnable code

- [code/flags.ts](code/flags.ts): A coin flip per request against hash bucketing, a ramp from 1% to 100%, two experiments with and without a per-flag salt, a flag-service outage with remote and local evaluation, a kill switch, and flag debt

---

← [Configuration](../01-configuration/) · [Startup and Warm-up](../03-startup-and-warm-up/) →
