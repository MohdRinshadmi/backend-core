# Sagas — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Orchestrator as a service
Sagas defined as data, workers that take due ones from a table with `SKIP LOCKED`, backoff, time limits, and a page showing each one's history.

## 2. Isolation
Two sagas work on the same stock and the same customer at once. Show a wrong result, and prevent it with reservations and with a lock on the customer.

## 3. Compensation overtakes
Let messages arrive late and in the wrong order, so that "release" comes before "reserve". All services must still end up right.

**Hint:** remember the keys of cancelled actions, even those you have never seen.

## 4. Temporal
Write the same saga with Temporal or a similar tool. Which code disappears, and which questions remain yours?
