# Continuous Delivery — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Switching back is instant, because the old version is still running. "All at once" needs another 2 minutes to redeploy the old version, during which everyone still gets the bad one.

**2.** With 0.1% baseline errors, some random error sooner or later pushes the count above the expected value for a moment. Without a minimum sample and a margin for normal variation, that is treated as a failure.

**3.** Until no old version runs anywhere (all pods, all workers, delayed jobs) and you are sure you will not roll back to it. Dropping it earlier breaks those.

## B. Build

**4.** More good releases are rolled back by mistake, because 50 requests at 0.1% baseline give too little evidence. The bad release is caught a little earlier, saving very few failed requests. The trade is poor.

**5.** 5% × 100 × 5% × 300 s = 75 failed requests plus the rollback time. Still much better than blue-green, because only 5% are exposed, but 7 times worse than automatic analysis.

**6.** Deploy 1: add the three columns. Job: backfill from `address`. Deploy 2: code writes both and reads the new columns. Check that all rows are filled. Deploy 3: stop writing `address`. Deploy 4, later: drop `address`.

**7.** `resources: [../../base]`, `replicas: [{ name: api, count: 2 }]`, a patch for the Ingress host, and `configMapGenerator` with `LOG_LEVEL=debug` and `behavior: merge`.

## C. Reason

**8.** The opposite: deploy smaller and more often. Automate the pipeline, add canaries and rollbacks, and measure change failure rate and time to restore. A freeze makes the next release bigger and riskier.

**9.** Not as a metric-based canary: 5% of 3 per minute gives almost no data. Use blue-green with a quick smoke test, or feature flags for chosen users.

**10.** Commit the fix to git and trigger a sync. Most GitOps tools can sync at once. A direct change will be reverted by the agent, or, if auto-sync is off, leaves git lying about production. If a direct change is truly needed, commit it right after.
