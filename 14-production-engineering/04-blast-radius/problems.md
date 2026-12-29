# Blast Radius — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A wave planner
Given regions with traffic shares, a maximum acceptable exposure per hour and a bake time, compute a rollout schedule that finishes as fast as possible.

**Hint:** expose low-traffic regions first, and grow the wave size as confidence grows.

## 2. Shuffle sharding with capacity
Extend part 2 so each host has finite capacity. When one of a tenant's hosts dies, the other must absorb its share. Find the k that minimises outages.

## 3. Blast radius report
For a service, list every dependency and classify it as global, regional, cell-local or optional. Mark which can take the service down.

## 4. Poison request quarantine
Detect a request that crashed two hosts (by a hash of its payload) and reject it at the edge for an hour.
