# Disaster Recovery — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Measure your RPO
Run PostgreSQL with a streaming replica in Docker Compose, write at a steady rate, kill the primary at random moments, and count lost writes.

**Hint:** record each committed ID on the client, and compare with what the promoted replica has.

## 2. Dependency map for DR
List everything a service needs to start and serve in a new region (images, secrets, DNS, certificates, identity, configuration) and where each lives.

## 3. Fencing with a lease
Implement leader election with a lease in SQLite or Redis, and show that a paused leader (simulate with a long sleep) cannot write after its lease expired.

## 4. DR cost model
For a given system, compute the yearly cost of each strategy and the expected cost of downtime, and choose.
