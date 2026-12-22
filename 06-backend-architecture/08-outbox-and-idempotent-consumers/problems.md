# Outbox and Idempotent Consumers — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Real relay
Build it with Postgres: `LISTEN/NOTIFY` to wake it, polling as a fallback, an advisory lock, batches, backoff, and a metric for the age of the oldest row.

## 2. Order under concurrency
Show in Postgres that a transaction with a smaller sequence number can commit later. Show how a relay that remembers "last seq" loses an event.

**Hint:** two `psql` windows are enough.

## 3. Crash test
Run producer, relay and consumer as separate processes, and kill them at random for ten minutes. At the end all sums must be right.

## 4. Webhooks from the outbox
Use the outbox to deliver webhooks (Module 03, Topic 10): one delivery row per endpoint, so that a dead customer server disturbs nobody else.
