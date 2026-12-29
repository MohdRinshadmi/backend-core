# Error Tracking and Profiling — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A mini error tracker
Build an HTTP endpoint that receives errors (type, message, stack, release, user), groups them by fingerprint into SQLite, tracks first seen, last seen, users and status, and flags new and regressed issues.

**Hint:** store the fingerprint inputs too, so you can explain why two events grouped.

## 2. Find the bottleneck
Write an API with three hidden performance problems: an O(n²) loop, a sync crypto call, and a large `JSON.stringify`. Load-test it, then use only profiles and event loop metrics to find all three.

## 3. Hunt a real leak
Write a server with a leak through event listeners or closures. Take two heap snapshots under load, compare them in Chrome DevTools, and write down the retainer path that leads to the leak.

## 4. Continuous profiling
Run Grafana Pyroscope with Docker, push profiles from a Node service with its SDK, deploy a slower version, and compare the two flame graphs with the diff view.
