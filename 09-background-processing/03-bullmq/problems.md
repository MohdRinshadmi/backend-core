# BullMQ — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Outbox to BullMQ
Write a relay that reads an outbox table and calls `add` with the outbox ID as `jobId`. Kill it at every possible point. How long must completed jobs be kept, so that no duplicates arise?

## 2. What does Redis see?
Run `redis-cli MONITOR` while one job goes through. Which keys exist, which type do they have, and which scripts are called?

## 3. Losing data on purpose
Set `maxmemory 20mb` with `allkeys-lru`, and add jobs until some disappear. How would you have noticed this in production?

## 4. Comparison
The same 50,000 empty jobs with BullMQ and with pg-boss or Graphile Worker. Compare throughput, delay and the number of lines. What would you choose for your project?
