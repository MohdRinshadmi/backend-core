# Observability Basics — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Incident replay
Take a real past incident from your work, or a public postmortem. For each question asked during it, write down which signal answered it, how long that took, and which signal would have answered it faster.

## 2. Wide events in a database
Emit one JSON event per request from a Node service into SQLite or ClickHouse. Write the query that compares slow requests with all requests for every field, like the script does.

**Hint:** `GROUP BY field, value` over a union of one subquery per field.

## 3. Cost model
For a service with 5,000 requests per second, design a plan: which signals, what retention, what sampling, and what it costs per month. Then cut the cost in half and say what you lose.

## 4. A naming standard
Write the field naming standard for a company with 30 services in three languages. Use OpenTelemetry semantic conventions where they exist.
