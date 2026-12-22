# Service Communication and API Gateways — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Build a gateway
Routing from a table, request IDs, JWT check, rate limit per client, timeouts, and a health page. Keep it under 300 lines, with no business rules.

## 2. Map of dependencies
From access logs with caller and target, draw a graph. Find cycles, the longest synchronous chain, and the service whose failure hurts most others.

## 3. From chain to events
A signup calls email, CRM, statistics and billing one after another. Change it so that the signup needs none of them. What must the user be told differently?

**Hint:** think about a failure in billing after the user is already logged in.

## 4. Slow is worse than down
Two services: let one answer after 30 s. Measure how many connections and how much memory the other one uses under load, with and without a timeout.
