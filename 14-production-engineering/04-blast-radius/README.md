# Topic 04 — Blast Radius

> Things will break. The design question is how much breaks with them. A good system turns "everything is down" into "one region, one cell, a few customers".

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

**Bulkheads in a ship.**

A ship's hull is divided into watertight compartments. A hole floods one compartment, and the ship stays afloat. Without bulkheads, one hole sinks the whole ship. Software has two kinds of holes: bad changes (we make them) and bad inputs or load (customers send them). Both need compartments.

## Where failures come from

Most large outages are not hardware failing. They are:

1. **Changes**: a deploy, a configuration push (Topic 01), a flag flip (Topic 02), a schema migration.
2. **Bad inputs and load**: one customer's request that crashes the parser, one tenant's traffic spike.
3. **Shared dependencies**: one database, one global control plane, one DNS provider that everything relies on.

Limiting the blast radius means for each: **how much of the system can one of these reach at once?**

## Limit changes in time: waves and bake time

Module 11, Topic 09 covers canaries: a small slice of traffic gets the new version and an automatic analysis compares it in minutes. Canaries catch bugs that show up fast. They miss **slow burns**: memory leaks, caches that fill, certificates that expire, jobs that run at midnight, data that corrupts slowly.

From the script, a release with a memory leak breaks instances 40 minutes after they get it. A 10-minute canary sees nothing. Six regions; rollback takes 30 minutes from the first failures:

| Rollout | Region-minutes of failure |
|---|---|
| All 6 regions at once | **180** (the worst case) |
| One region at a time, 15 minutes apart | 45 (25%) |
| 1 region, bake 1 hour, then 2, bake 1 hour, then 3 | **30** (17%) |

With waves, the problem shows up in the first region while the others still run the old version. **Bake time** is waiting long enough between waves for slow problems to appear. A typical large-scale pattern:

1. Canary in one zone of one region (minutes, automated analysis).
2. The rest of that region, bake for hours.
3. A few low-traffic regions, bake.
4. The remaining regions in waves, never all at once.

Apply the same waves to configuration and flags. Many global outages were changes that skipped the waves because they were "only configuration".

## Limit faults in space: cells

A **cell** is a complete, independent copy of the service stack (app servers, database, cache, queues) serving a subset of customers. A thin **routing layer** sends each customer to their cell. Cells share nothing in the request path.

From the script: 20 hosts, 10,000 tenants. One tenant sends a request that crashes any host that handles it. Its client retries on another host (3 attempts), twice a second. A crashed host restarts in 30 s:

| Layout | Other tenants down | Tenants affected |
|---|---|---|
| One shared fleet | **99.5%** of the time | 9,999 |
| 4 cells of 5 hosts | 25.0% | 2,499 |
| Shuffle sharding: 2 of 20 hosts per tenant | **0.6%** | 56 |

In the shared fleet, retries carry the poison to every host, and the restarts never catch up. Cells limit it to one cell: one quarter of customers.

Cells also help with changes: deploy cell by cell, like regions. And they set a maximum size: a cell is tested at its maximum load, and you grow by adding cells, not by making the one big system bigger.

The costs: the routing layer must be very simple and very reliable; operations across cells (global search, admin reports) need extra work; each cell has fixed overhead.

## Shuffle sharding

Instead of assigning each tenant to one fixed group, give each tenant a **random small set** of hosts (here 2 of 20). Two tenants share their whole set only by bad luck. With 2 of 20 hosts there are 190 different pairs, so only about 1 tenant in 190 has exactly the poison tenant's pair. Tenants that share one host still have the other. With 4 of 100 hosts, the chance of sharing the whole set is 1 in 3.9 million.

Shuffle sharding needs clients or a router that retries on the other hosts of the tenant's set, and it works best for stateless work. AWS Route 53 uses it to isolate customers' DNS zones.

## Bulkheads inside a service

The same idea at small scale (Module 07, Topics 08 to 11):

- **Separate pools** per dependency: a slow payment provider exhausts its own connection pool, not the one for the database.
- **Per-tenant limits**: rate limits and quotas so one tenant cannot use all capacity.
- **Separate queues** per job type or customer tier (Module 09, Topic 07).
- **Timeouts and circuit breakers** so a failing dependency does not hold all threads.
- **Separate deployments** for critical and non-critical endpoints (checkout and recommendations do not share pods).

## Shared dependencies

Every global, shared thing is a blast radius of 100%:

| Shared thing | Risk | Mitigation |
|---|---|---|
| Global control plane (auth, config, feature flags) | It goes down, every region goes down | Regions keep working with cached data (static stability) |
| One database for everything | One bad query slows every feature | Separate databases per service or cell |
| Deploy pipeline | A bad change everywhere at once | Waves, bake time |
| DNS, CDN, cloud region | Outside your control | Multiple providers or regions for the critical path (Topic 06) |

**Static stability**: the data plane (serving requests) keeps working when the control plane (changing configuration, scaling) is down, with the last known state. Topic 02's local flag evaluation is an example.

## In production

- Every change, code or configuration, goes out in waves with bake time, and can be stopped and reverted.
- Large services are split into cells or shards with a simple router. A cell has a known maximum size.
- Multi-tenant systems have per-tenant limits and, where it matters, shuffle sharding.
- Regions do not depend on another region or a global service to keep serving.
- "What is the blast radius?" is a standard question in design reviews.

## Common mistakes

- Canary for 10 minutes, then everywhere: slow burns pass.
- Configuration and flag changes pushed globally, without waves.
- Unlimited client retries that carry a poison request to every host.
- One shared pool, queue or database for critical and non-critical work.
- A "regional" system whose authentication lives in one other region.

## Advantages and disadvantages

**Advantages**

- Incidents affect a fraction of users instead of all.
- Changes can be stopped before they reach most users.
- Capacity grows by adding identical cells.

**Disadvantages**

- Slower rollouts: days instead of minutes for a global change.
- More infrastructure, more fixed cost, and a routing layer to build.
- Cross-cell features are harder.

## When to use it, and when not

**Use it when**

- Waves and bake time: as soon as you have more than one region or a meaningful number of users.
- Cells and shuffle sharding: multi-tenant systems where one customer can hurt others, and very large services.

**Avoid it when**

- Cells for a small product with one database and a handful of customers: the overhead is not worth it yet.

## Interview questions

**What is a cell-based architecture?** The system is split into identical, independent copies, each serving a subset of customers through a thin router, sharing nothing in the request path. A failure or a bad deploy affects one cell's customers, and the system grows by adding cells.

**What problem does shuffle sharding solve?** In plain sharding, a bad tenant takes down its whole shard and every tenant in it. Giving each tenant a random combination of a few hosts makes it very unlikely that another tenant shares all of them, so a poison tenant affects almost nobody else.

## Exercises

1. Why does a 10-minute canary not catch a memory leak that breaks instances after 40 minutes?
2. With 8 hosts and 2 hosts per tenant, what fraction of tenants share the exact pair of a poison tenant?

<details><summary>Answers</summary>

1. The analysis is over before the problem starts. Only bake time longer than the delay of the failure can catch it.
2. There are 8 × 7 / 2 = 28 pairs, so about 1 in 28, or 3.6%.
</details>

## Summary

Most outages come from changes and from bad inputs, so limit how far each can reach. In time: waves with bake time catch slow burns that a canary misses; a memory leak caused 180 region-minutes of failure deployed everywhere, 45 one region every 15 minutes, and 30 with hour-long bakes. In space: cells and shuffle sharding. A poison tenant took down 99.5% of a shared fleet, a quarter of a celled one, and 0.6% with shuffle sharding of 2 hosts out of 20. Inside services, bulkheads (pools, limits, queues) and static stability play the same role.

## Quiz

1. Name three sources of large outages.
2. What does bake time catch that a canary does not?
3. What is a cell?
4. How does shuffle sharding limit damage?
5. What is static stability?

<details><summary>Quiz answers</summary>

1. Changes (code, configuration, flags), bad inputs or load from one customer, shared dependencies.
2. Slow-burning problems: leaks, filling caches, time-based jobs, slow data corruption.
3. A complete, independent copy of the stack serving a subset of customers, behind a thin router.
4. Each tenant gets a random small set of hosts, so few tenants share all of them with a bad tenant.
5. The data plane keeps serving with the last known state when the control plane is unavailable.

</details>

## Runnable code

- [code/blast-radius.ts](code/blast-radius.ts): Deploy waves and bake time against a slow memory leak, and a poison tenant on a shared fleet, in cells, and with shuffle sharding

---

← [Startup and Warm-up](../03-startup-and-warm-up/) · [Capacity Planning](../05-capacity-planning/) →
