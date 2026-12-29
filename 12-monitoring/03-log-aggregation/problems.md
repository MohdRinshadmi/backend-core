# Log Aggregation — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A local stack
Run Loki and Grafana (or OpenSearch and its dashboards) with Docker Compose, and ship the JSON logs of a Node app with Fluent Bit or Alloy. Find all lines of one request.

## 2. Lose logs on purpose
In a kind cluster, run a pod that logs 5,000 lines per second with numbered lines. Stop the agent for 3 minutes, then restart it. Count the missing numbers in the store.

**Hint:** the gap starts at the oldest rotated file that was deleted.

## 3. Elasticsearch vs Loki
Load the same million log lines into both. Compare disk usage, ingestion time, and the time of five typical queries.

## 4. A cost dashboard
Build a dashboard of log volume per service and level per day, with the cost. Add an alert when a service's volume grows by more than 50% day over day.
