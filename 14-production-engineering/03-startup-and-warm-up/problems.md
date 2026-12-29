# Startup and Warm-up — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Pool budget check in CI
Read every Deployment's `maxReplicas`, `maxSurge` and pool size settings for one database and fail CI when the sum exceeds its limit.

**Hint:** HPA manifests have `maxReplicas`; pool size comes from configuration (Topic 01).

## 2. Measure your own cold start
Instrument a service to report time to ready and the latency of its first 1,000 requests after each start. Plot them per deploy.

## 3. Adaptive warm-up
Record the hottest keys every hour into a shared store, and preload exactly those on startup, with a time budget.

## 4. Retry storm simulator
Extend part 4 with a database whose capacity drops when overloaded (each failed handshake costs CPU) and compare full jitter, equal jitter and decorrelated jitter.
