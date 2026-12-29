# Blast Radius — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Waves at 0, 15 and 30 minutes ship before the first failure at 40 minutes, and fail for 30, 15 and 0 minutes until the rollback at 70. Waves at 45, 60 and 75 never ship.

**2.** Each failed attempt is retried on another host and kills it too, so one request kills up to three hosts, and the poison spreads to every host faster than they restart.

**3.** Tenants whose two hosts are exactly the poison tenant's two: about 10,000 / 190 ≈ 53. Plus a few seconds where both of a tenant's hosts were dead at once for other reasons.

## B. Build

**4.** With a 2-hour delay, all three plans ship everything before the first failure, so they are equal. The bake must be longer than the slowest failure you want to catch: hours, or a day for the first region.

**5.** The poison kills 2 hosts a second instead of up to 6. With 20 hosts and 30 s restarts, the fleet still dies: fewer retries alone do not fix it, isolation does.

**6.** 10 cells of 2: the poison takes one cell, 10% of tenants. Shuffle sharding with the same hosts: about 0.5%. Cells are simpler to operate; shuffle sharding isolates better for stateless work.

**7.** The tenant's data (database rows, files, cache entries, queued jobs) must be copied, then the routing entry switched, then the old copy deleted. Writes during the move need a short freeze or double writes.

## C. Reason

**8.** 100%: if it is down, no region can start. Cache the configuration locally and start with the last known version (static stability), replicate the service per region, and push changes in waves.

**9.** No. Cells pay off for large or multi-tenant systems where one customer or one bad deploy can hurt everyone. For small services, waves and bulkheads are enough.

**10.** Keep it tiny and stateless, run many copies, cache the routing table locally, and make it the most conservative thing to change (rarely, in waves).
