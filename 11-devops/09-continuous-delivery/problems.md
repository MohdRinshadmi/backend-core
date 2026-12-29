# Continuous Delivery — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A full pipeline
Build CI → image by digest → commit to a GitOps repo → Argo CD syncs staging → smoke test → automatic pull request for production. Measure lead time from commit to production.

## 2. Canary with real metrics
Install Argo Rollouts and Prometheus in kind. Deploy a version that fails 5% of requests, and let an AnalysisTemplate roll it back. Then deploy a good one and check that it passes.

**Hint:** compare the canary's error rate with the stable version's in the same query.

## 3. Rollback drill
In a staging environment, deploy a version with a schema change, roll back the code, and see what breaks. Redo it with expand and contract.

## 4. DORA for your team
Compute the four DORA metrics for a real repository from its git history, deploy records and incident tickets. What would you improve first?
