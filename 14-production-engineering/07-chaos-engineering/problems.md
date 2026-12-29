# Chaos Engineering — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Chaos proxy
Write a TCP proxy that can add latency, drop connections and corrupt bytes, controlled by an HTTP API, and use it between a service and PostgreSQL.

**Hint:** Toxiproxy's API is a good model.

## 2. Experiment as code
Describe experiments in YAML (steady state query, fault, abort, duration) and write a runner that executes them against the script's services.

## 3. Retry storm discovery
Add retries (3 attempts, no backoff) to the naive checkout and show how a latency fault in recommendations triples its load.

## 4. Game day
Plan and run a 90-minute game day for a small system in Docker Compose: kill the database, observe alerts, follow the runbook, and write up findings.
