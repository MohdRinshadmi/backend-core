# Topic 09 — Continuous Delivery

> Deploying should be so boring that you do it ten times a day. That is only possible when every deploy is small, every step is automated, and every mistake can be undone in a minute.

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

**A restaurant introducing a new dish.**

The kitchen does not cook the dish again for each table from a slightly different recipe. The plate the chef tasted is the plate that goes out (**build once, promote**).

A careful restaurant does not put the dish on every table on Saturday night. It first serves it to two tables and watches their faces (**canary**). If they wince, the dish goes back, and only two tables noticed. The old menu is kept ready until the new one has proven itself (**blue-green**, **rollback**).

If the new dish needs a new kind of plate, the kitchen first buys the plates while the old dish is still served on the old ones, and throws the old plates away only weeks later (**expand and contract**).

And the menu on the wall is the truth. If a waiter scribbles something on it at night, the manager restores it in the morning (**GitOps**).

## Delivery and deployment

| Term | Means |
|---|---|
| **Continuous delivery** | Every green commit on `main` *could* go to production with one click |
| **Continuous deployment** | Every green commit on `main` *does* go to production, automatically |

Both need the same foundation. The difference is only whether a person presses the button.

Small, frequent deploys are **safer** than big, rare ones. A deploy with one change that breaks something has one suspect. A monthly release with 300 changes has 300.

## Build once, promote

CI produces one artifact with an immutable name: the image digest (Topic 08). Every environment runs **that** artifact. Only the configuration differs, and it comes from outside: environment variables, ConfigMaps, secrets.

From the script: staging was built on Tuesday and tested. Production is rebuilt on Thursday from the same commit, but a dependency published a new minor version in between:

| | Image | Dependency |
|---|---|---|
| Tested in staging | `sha256:cdd8f0b01f` | 1.2.0 |
| Production, rebuilt | `sha256:1618fa6deb` | **1.3.0**, never tested |
| Production, promoted | `sha256:cdd8f0b01f` | 1.2.0 |

A lock file reduces this risk, but base images, system packages and build tools change too. Only promoting the same digest guarantees that production runs what was tested.

```
commit → CI → image@sha256:… → staging (deploy + smoke tests) → production (the same digest)
```

## Release strategies

From the script: a release with 5% errors instead of 0.1%, 100 requests per second. A person is paged after 5 minutes, and a redeploy takes 2 minutes:

| Strategy | How | Failed requests |
|---|---|---|
| All at once (recreate) | Replace everything | 2,100 |
| Rolling, 10% per minute | Topic 05 | 750 |
| Blue-green | Start the new version next to the old one, switch all traffic, switch back if needed | 1,500 |
| **Canary 5%, automatic analysis** | Send 5% of traffic to the new version, compare metrics, roll back automatically | **10** |

- **Rolling** limits the damage by how far the rollout got before somebody noticed.
- **Blue-green** gives an instant rollback (the old version is still running), but every user hits the bad version until then. It also needs double capacity during the switch.
- **Canary** exposes a few users, and lets a machine decide in minutes. It is the only strategy here that does not depend on a person noticing.

**Feature flags** are a fifth way: the code is deployed but switched off, and the feature is turned on for 1%, then 10%, then everybody, without a deploy (Module 14). Deploy and release become separate decisions.

## Canary analysis

A canary is only as good as its analysis. It compares the canary with the baseline (the old version, at the same time, on the same traffic):

- Error rate, p99 latency, and a business metric (orders per minute).
- **Only with enough requests.** From the script, on 200 *good* releases:

| Analysis | Good releases rolled back by mistake |
|---|---|
| Any error above the baseline, from the first request on | **169 of 200** |
| At least 200 requests, and errors about 3 standard deviations above normal | 1 of 200 |

With a baseline of 0.1% errors, one unlucky error in the first 50 requests says nothing. A jumpy analysis blocks every deploy, and teams switch it off. Argo Rollouts and Flagger run these steps and queries for you.

```yaml
# Argo Rollouts (sketch)
strategy:
  canary:
    steps:
      - setWeight: 5
      - pause: { duration: 10m }      # analysis runs during the pause
      - setWeight: 25
      - pause: { duration: 10m }
      - setWeight: 100
```

## Rollback needs compatible data

Rolling back the code is easy. Rolling back the **database** is not. During every rolling or canary deploy, old and new versions run at the same time. So every schema change must work with both.

From the script, renaming `name` to `first_name` + `last_name`:

| Plan | Old app | New app |
|---|---|---|
| **In one step:** rename, deploy v2 | **BROKEN** | works |
| 1. Expand: add columns, backfill | works | works |
| 2. Deploy v2, which writes both | works | works |
| 3. Contract: drop `name`, days later | broken (but long gone) | works |

In one step, old pods still serving during the rollout fail, and a rollback to v1 is impossible, because its column is gone. **Expand and contract** keeps both versions working until the old one is gone for good (Module 04, Topic 09). The same rule applies to API fields, event formats and job payloads (Module 09, Topic 09).

Run migrations as a **separate step before the deploy** (a Job), never inside the app's startup with many replicas racing.

## Manifests per environment

Staging and production run the same image, but with different replicas, resources, hostnames and config. Two common tools:

- **Kustomize**: a `base/` with plain YAML, and `overlays/staging`, `overlays/production` with patches. Built into `kubectl apply -k`.
- **Helm**: a chart with templates and a `values.yaml` per environment. Good for packaging software for others. Templating YAML is error-prone.

One detail matters: **changing a ConfigMap does not restart pods.** From the script:

| ConfigMap name | `LOG_LEVEL` changed in git |
|---|---|
| Fixed: `api-config` | Pods keep the old value until they happen to restart |
| With content hash: `api-config-a1b2c3` (Kustomize `configMapGenerator`) | The pod template changes, so a normal, safe rollout |

A config change is a change. It should roll out, be watched and be rolled back like code.

## GitOps

The desired state of every environment lives in a git repository. An agent in the cluster (**Argo CD**, **Flux**) compares it with the live state and applies the difference, again and again. Like a Kubernetes controller, for your whole environment (Topic 04).

From the script: somebody runs `kubectl edit` at night and changes replicas and image. The agent finds the drift and reverts it at the next sync.

- **Deploy** = a commit that changes the image digest. CI can open it automatically.
- **Rollback** = `git revert`.
- **Audit** = `git log`: who changed what, when, reviewed by whom.
- The cluster **pulls**. CI does not need credentials for production.

## Measuring delivery

The four **DORA metrics** describe how well a team delivers:

| Metric | Strong teams |
|---|---|
| Deployment frequency | Several times a day |
| Lead time from commit to production | Under a day |
| Change failure rate | Low, and falling |
| Time to restore after a failure | Under an hour |

Speed and stability are not a trade-off. Teams that deploy small changes often are better at both.

## In production

- **Deploy during working hours**, when the people who know the change are awake.
- **Automate the rollback trigger**: rollout status, smoke tests, canary analysis. A person should not have to notice first.
- **One change at a time** through the pipeline. Batching releases brings back the 300 suspects.
- **Show what runs where**: a page or `kubectl get` output with the commit of every environment.
- **Practise rollbacks.** A rollback path that was never used will not work on the day you need it.

## Common mistakes

- Rebuilding the image for each environment.
- Destructive migrations in the same deploy as the code that needs them.
- Canary analysis on too few requests, or without a baseline.
- `kubectl apply` from laptops alongside GitOps, so git is no longer the truth.
- ConfigMap changes that never reach running pods.
- "Release day": many changes, rarely, with everyone afraid.

## Advantages and disadvantages

**Advantages**

- Small, frequent, reversible changes: fewer incidents, shorter ones.
- Production runs exactly what was tested.
- History, review and rollback for every environment, through git.

**Disadvantages**

- Needs good tests, monitoring and backward-compatible changes. Without them, frequent deploys are frequent risks.
- Canary tooling and analysis take effort to set up well.
- Expand and contract takes more steps than a direct change.

## When to use it, and when not

**Use it when**

- Any service with real users. Start with build-once-promote and rolling updates, add canaries when traffic is large enough to measure.

**Avoid it when**

- Continuous *deployment* without the safety net: no tests worth the name, no monitoring, no rollback. Fix those first. Canaries on very low traffic say nothing, so use blue-green or feature flags there.

## Interview questions

**Why build once and promote, instead of building per environment?** A rebuild can pick up different dependencies, base images or tools, so production would run something never tested. Promoting the same digest guarantees identical code, and only configuration differs.

**How do you deploy a database schema change safely?** Expand and contract: add new structures first in a backward-compatible way, deploy code that works with both, migrate data, and remove the old structures only when no old code runs and no rollback is needed.

## Exercises

1. A canary gets 5% of 100 requests per second. How long until it has 200 requests?
2. Why can blue-green not protect you from a destructive migration?

<details><summary>Answers</summary>

1. 5 per second: 40 seconds.
2. Both colours share the same database. If the migration breaks the old version, switching back to blue does not help.
</details>

## Summary

Continuous delivery keeps `main` always deployable, and continuous deployment ships every green commit. Build one artifact and promote the same digest through every environment. A canary with an automatic analysis exposes the fewest users to a bad release, but the analysis needs enough requests and a baseline. Rollbacks only work if the data stays compatible, so change schemas by expand and contract. Config changes must roll out like code. GitOps makes git the truth: deploy by commit, roll back by revert, and drift is reverted automatically.

## Quiz

1. What is the difference between continuous delivery and continuous deployment?
2. What exactly is promoted from staging to production?
3. Why does a canary need a minimum number of requests before judging?
4. What are the three steps of expand and contract?
5. What does a GitOps agent do with a change made by `kubectl edit`?

<details><summary>Quiz answers</summary>

1. Delivery: every green commit could be deployed with one click. Deployment: it is deployed automatically.
2. The same image digest. Only configuration differs per environment.
3. With few requests, random errors look like a bad release, and good releases are rolled back.
4. Expand (add, backfill), migrate the code (works with both), contract (remove the old part later).
5. It sees the drift from git and reverts it at the next sync.

</details>

## Runnable code

- [code/delivery.ts](code/delivery.ts): A rebuild that ships an untested dependency, four release strategies against a bad version, canary analysis on good releases, a column rename in one step and by expand and contract, and GitOps drift and config rollouts

---

← [Continuous Integration](../08-continuous-integration/) · [Infrastructure as Code](../10-infrastructure-as-code/) →
