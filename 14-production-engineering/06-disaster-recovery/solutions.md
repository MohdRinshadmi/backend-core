# Disaster Recovery — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** 95% of the time the lag is 0.1 to 0.3 s, so 95% of failures lose 50 to 150 writes. The 5% of peak moments, with 5 to 60 s of lag, show up only above p95.

**2.** The restore: 1,024 of 1,149 minutes. Faster storage, parallel restore, smaller databases (sharding, archiving), or switching to a strategy with replicated data.

**3.** The 3% of clients that ignore the TTL and cache for 6 hours. Short TTLs do not fix clients that never re-resolve.

## B. Build

**4.** Logical mistakes noticed within the hour: a bad `DELETE` can be stopped before the delayed replica applies it, and data copied back from it.

**5.** The restore drops to about 100 minutes. Detection, decision and provisioning become a large share, so automation and runbooks matter more.

**6.** Give the old primary a lease that expires 10 s after the partition. Only writes in those 10 s can conflict; promote the replica only after the lease has surely expired (lease time plus clock margin), and conflicts drop to 0.

**7.** Include: how to confirm the region is down, who decides, the commands to promote and scale, how to switch traffic, how to verify, how to communicate, and how to fail back later.

## C. Reason

**8.** Show the cost and complexity of each level, and classify systems: a few critical ones get near-zero RPO and fast RTO, most get hours. Agree per system.

**9.** Automatic for zone failures and well-understood cases with fencing. Many teams keep regional failover a human decision, executed by automation, because a false failover has its own costs.

**10.** New instances in the DR region cannot pull images, so it cannot scale or even start. Replicate the registry to the DR region and test it.
